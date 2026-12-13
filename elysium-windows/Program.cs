using System.Reflection;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace ElysiumObserver;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new ObserverWindow());
    }
}

internal sealed class ObserverWindow : Form
{
    private const string GameHost = "elysium-observer.invalid";
    private const string StartPage = "https://" + GameHost + "/index.html";
    private const string PagePolicy =
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data:; object-src 'none'; base-uri 'none'; connect-src 'none'; " +
        "frame-ancestors 'none'; form-action 'none'";
    private static readonly Assembly Assembly = typeof(ObserverWindow).Assembly;
    private readonly WebView2 view = new()
    {
        Dock = DockStyle.Fill,
        DefaultBackgroundColor = Color.FromArgb(21, 26, 22),
        AllowExternalDrop = false
    };

    public ObserverWindow()
    {
        Text = "Elysium Online — CPU観察";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(525, 580);
        var workArea = Screen.FromPoint(Cursor.Position).WorkingArea;
        ClientSize = new Size(Math.Min(1390, workArea.Width - 52), Math.Min(930, workArea.Height - 90));
        BackColor = view.DefaultBackgroundColor;
        if (Environment.ProcessPath is string executable)
        {
            Icon = Icon.ExtractAssociatedIcon(executable);
        }
        Controls.Add(view);
        Shown += InitializeGame;
    }

    private async void InitializeGame(object? sender, EventArgs args)
    {
        Shown -= InitializeGame;
        try
        {
            var profile = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "ElysiumOnline", "Observer", "WebView2");
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            if (IsDisposed)
            {
                return;
            }
            await view.EnsureCoreWebView2Async(environment);
            if (IsDisposed)
            {
                return;
            }

            var core = view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.NewWindowRequested += (_, opening) => opening.Handled = true;
            core.PermissionRequested += (_, permission) => permission.State = CoreWebView2PermissionState.Deny;
            core.NavigationStarting += (_, nav) => nav.Cancel = nav.Uri != StartPage;
            core.AddWebResourceRequestedFilter("https://" + GameHost + "/*",
                CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
            core.WebResourceRequested += ServeGameFile;
            core.Navigate(StartPage);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            FailStartup("Microsoft Edge WebView2 Runtime が必要です。Windows のアプリ設定で確認してください。");
        }
        catch (Exception error)
        {
            FailStartup("ゲームの起動に失敗しました。\n" + error.Message);
        }
    }

    private void ServeGameFile(object? sender, CoreWebView2WebResourceRequestedEventArgs request)
    {
        var uri = new Uri(request.Request.Uri);
        var filename = uri.AbsolutePath.TrimStart('/');
        var mime = Path.GetExtension(filename) switch
        {
            ".html" => "text/html; charset=utf-8",
            ".js" => "text/javascript; charset=utf-8",
            ".css" => "text/css; charset=utf-8",
            ".webp" => "image/webp",
            _ => null
        };
        var content = mime is not null && !filename.Contains('/')
            ? Assembly.GetManifestResourceStream("Game." + filename) : null;
        var environment = view.CoreWebView2.Environment;
        if (content is null)
        {
            request.Response = environment.CreateWebResourceResponse(null, 404, "Not Found", "");
            return;
        }

        var headers = $"Content-Type: {mime}\r\nX-Content-Type-Options: nosniff";
        if (mime!.StartsWith("text/html", StringComparison.Ordinal))
        {
            headers += $"\r\nContent-Security-Policy: {PagePolicy}";
        }
        request.Response = environment.CreateWebResourceResponse(content, 200, "OK", headers);
    }

    private void FailStartup(string message)
    {
        if (IsDisposed)
        {
            return;
        }
        MessageBox.Show(this, message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
        Close();
    }
}
