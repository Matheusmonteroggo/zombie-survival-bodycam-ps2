package com.matheusmonteroggo.noitenamata;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

/**
 * Cliente Android do Noite na Mata.
 *
 * E um shell WebView: carrega o deploy do Render (o mesmo usado pelo cliente
 * desktop) em tela cheia, mantendo o jogo 100% no servidor. Nada do jogo e
 * empacotado dentro do APK, entao qualquer update publicada no Render chega
 * ao celular sem precisar gerar um APK novo.
 */
public class MainActivity extends Activity {
    private static final String TAG = "NoiteNaMata";
    private static final String GAME_URL = "https://zombie-survival-bodycam-ps2.onrender.com/";
    private static final String GAME_HOST = "zombie-survival-bodycam-ps2.onrender.com";
    private static final String APP_VERSION = "1.6.1";
    private static final long SLOW_HINT_DELAY_MS = 12000L;
    private static final int AUDIO_PERMISSION_REQUEST = 4101;

    private FrameLayout root;
    private WebView webView;
    private View loadingView;
    private View offlineView;
    private TextView loadingHint;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;
    private boolean pageHadError = false;
    private final List<PermissionRequest> pendingAudioRequests = new ArrayList<>();
    private boolean audioPermissionRequestInFlight = false;

    private final Handler handler = new Handler(Looper.getMainLooper());

    private final Runnable slowHint = new Runnable() {
        @Override
        public void run() {
            if (loadingView != null && loadingView.getVisibility() == View.VISIBLE) {
                loadingHint.setText(R.string.loading_slow);
            }
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(R.layout.activity_main);

        root = findViewById(R.id.root);
        webView = findViewById(R.id.webview);
        loadingView = findViewById(R.id.loading);
        offlineView = findViewById(R.id.offline);
        loadingHint = findViewById(R.id.loading_hint);

        Button retry = findViewById(R.id.retry);
        retry.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                loadGame();
            }
        });

        configureWebView();

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
            showGame();
        } else {
            loadGame();
        }
        enterImmersive();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUserAgentString(settings.getUserAgentString() + " NoiteNaMata/" + APP_VERSION);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }

        webView.setBackgroundColor(Color.parseColor("#050805"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setLongClickable(false);
        webView.setHapticFeedbackEnabled(false);
        webView.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                return true;
            }
        });
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        }

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new GameWebViewClient());
        webView.setWebChromeClient(new GameChromeClient());
    }

    private void loadGame() {
        pageHadError = false;
        offlineView.setVisibility(View.GONE);
        loadingView.setVisibility(View.VISIBLE);
        loadingHint.setText(R.string.loading_hint);
        handler.removeCallbacks(slowHint);
        handler.postDelayed(slowHint, SLOW_HINT_DELAY_MS);
        webView.loadUrl(GAME_URL);
    }

    private void showGame() {
        handler.removeCallbacks(slowHint);
        loadingView.setVisibility(View.GONE);
        offlineView.setVisibility(View.GONE);
    }

    private void showOffline() {
        handler.removeCallbacks(slowHint);
        loadingView.setVisibility(View.GONE);
        offlineView.setVisibility(View.VISIBLE);
    }

    private boolean isGameUrl(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null) return false;
        if (!scheme.equals("http") && !scheme.equals("https")) return false;
        String host = uri.getHost();
        return host != null && (host.equalsIgnoreCase(GAME_HOST) || host.endsWith(".onrender.com"));
    }

    private void openExternal(Uri uri) {
        if (uri == null) return;
        String scheme = uri.getScheme();
        if (scheme == null) return;
        if (!scheme.equals("http") && !scheme.equals("https") && !scheme.equals("mailto")) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException error) {
            Log.w(TAG, "Nenhum app para abrir " + uri, error);
        }
    }

    /**
     * O WebView so entrega o microfone se o app conceder o PermissionRequest
     * e tambem tiver a permissao RECORD_AUDIO aprovada pelo usuario.
     * Camera e outros recursos continuam sempre negados.
     */
    private void handlePermissionRequest(PermissionRequest request) {
        Uri origin = request.getOrigin();
        if (origin == null || !isGameUrl(origin)) {
            request.deny();
            return;
        }

        boolean wantsAudio = false;
        for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
                wantsAudio = true;
                break;
            }
        }
        if (!wantsAudio) {
            request.deny();
            return;
        }

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
            return;
        }

        pendingAudioRequests.add(request);
        requestAudioPermission();
    }

    private void requestAudioPermission() {
        if (audioPermissionRequestInFlight) return;
        audioPermissionRequestInFlight = true;
        requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, AUDIO_PERMISSION_REQUEST);
    }

    private void showMicrophoneSettingsDialog() {
        new AlertDialog.Builder(this)
                .setTitle(R.string.mic_permission_title)
                .setMessage(R.string.mic_permission_message)
                .setPositiveButton(R.string.mic_permission_open_settings,
                        new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface dialog, int which) {
                                Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                        Uri.fromParts("package", getPackageName(), null));
                                try {
                                    startActivity(intent);
                                } catch (ActivityNotFoundException error) {
                                    Log.w(TAG, "Nao foi possivel abrir as configuracoes do app", error);
                                }
                            }
                        })
                .setNegativeButton(R.string.mic_permission_cancel, null)
                .show();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode != AUDIO_PERMISSION_REQUEST) {
            super.onRequestPermissionsResult(requestCode, permissions, grantResults);
            return;
        }

        audioPermissionRequestInFlight = false;
        boolean granted = grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;

        List<PermissionRequest> pending = new ArrayList<>(pendingAudioRequests);
        pendingAudioRequests.clear();
        for (PermissionRequest request : pending) {
            if (granted) {
                request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
            } else {
                request.deny();
            }
        }

        // Se o usuario marcou "nao perguntar novamente", o Android nao mostra
        // mais o dialogo; oferece o atalho para as configuracoes do app.
        if (!granted && !pending.isEmpty()
                && !shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)) {
            showMicrophoneSettingsDialog();
        }
    }

    private void enterImmersive() {
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams attributes = getWindow().getAttributes();
            attributes.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(attributes);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enterImmersive();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onPause() {
        handler.removeCallbacks(slowHint);
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
        enterImmersive();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        for (PermissionRequest request : pendingAudioRequests) {
            try {
                request.deny();
            } catch (RuntimeException ignored) {
                // Requisicao ja finalizada pelo WebView.
            }
        }
        pendingAudioRequests.clear();
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.stopLoading();
            webView.destroy();
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (customView != null) {
            if (customViewCallback != null) customViewCallback.onCustomViewHidden();
            return;
        }
        if (webView.canGoBack()) {
            webView.goBack();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle(R.string.exit_title)
                .setMessage(R.string.exit_message)
                .setPositiveButton(R.string.exit_confirm, new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        finish();
                    }
                })
                .setNegativeButton(R.string.exit_cancel, null)
                .show();
    }

    private final class GameWebViewClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (isGameUrl(uri)) return false;
            openExternal(uri);
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            pageHadError = false;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (!pageHadError) showGame();
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) {
                pageHadError = true;
                Log.w(TAG, "Falha ao carregar " + request.getUrl() + ": " + error.getDescription());
                showOffline();
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
            // Render free responde 502/503 enquanto a instancia acorda.
            if (request.isForMainFrame() && errorResponse.getStatusCode() >= 500) {
                pageHadError = true;
                showOffline();
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            Log.e(TAG, "Renderizador do WebView morreu (crash=" + detail.didCrash() + ")");
            root.removeView(view);
            view.destroy();
            webView = new WebView(MainActivity.this);
            root.addView(webView, 0, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT));
            configureWebView();
            loadGame();
            return true;
        }
    }

    private final class GameChromeClient extends WebChromeClient {
        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (customView != null) {
                callback.onCustomViewHidden();
                return;
            }
            customView = view;
            customViewCallback = callback;
            root.addView(view, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT));
            webView.setVisibility(View.GONE);
            enterImmersive();
        }

        @Override
        public void onHideCustomView() {
            if (customView == null) return;
            root.removeView(customView);
            customView = null;
            webView.setVisibility(View.VISIBLE);
            if (customViewCallback != null) {
                customViewCallback.onCustomViewHidden();
                customViewCallback = null;
            }
            enterImmersive();
        }

        @Override
        public void onPermissionRequest(final PermissionRequest request) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    handlePermissionRequest(request);
                }
            });
        }

        @Override
        public boolean onConsoleMessage(ConsoleMessage message) {
            Log.d(TAG, message.message() + " @" + message.sourceId() + ":" + message.lineNumber());
            return true;
        }
    }
}
