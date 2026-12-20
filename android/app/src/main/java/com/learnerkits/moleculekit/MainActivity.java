package com.learnerkits.moleculekit;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Map;
import java.util.Arrays;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final List<String> SCREENS = Arrays.asList(
        "/en", "/en/molecule-kit", "/en/molecules",
        "/en/simulations/molecule-builder-3d", "/en/simulations/molecular-geometry-3d",
        "/en/practice", "/en/periodic-table", "/en/library"
    );

    @Override
    protected void load() {
        super.load();
        Uri origin = Uri.parse(bridge.getLocalUrl());
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String path = url.getPath();
                if (path != null && path.endsWith("/")) {
                    path = path.substring(0, path.length() - 1);
                }
                if (request.isForMainFrame() && "GET".equals(request.getMethod())
                    && origin.getScheme().equals(url.getScheme())
                    && origin.getAuthority().equals(url.getAuthority())
                    && path != null && SCREENS.contains(path)) {
                    // Capacitor's default SPA fallback serves the homepage for extensionless URLs.
                    // Map full-page loads to Next's bundled HTML and preserve the visible app route.
                    Uri asset = url.buildUpon().path(path + "/index.html").build();
                    return super.shouldInterceptRequest(view, new ScreenRequest(request, asset));
                }
                return super.shouldInterceptRequest(view, request);
            }
        });
    }

    private static final class ScreenRequest implements WebResourceRequest {
        private final WebResourceRequest original;
        private final Uri asset;

        ScreenRequest(WebResourceRequest original, Uri asset) {
            this.original = original;
            this.asset = asset;
        }

        @Override public Uri getUrl() { return asset; }
        @Override public boolean isForMainFrame() { return original.isForMainFrame(); }
        @Override public boolean isRedirect() { return original.isRedirect(); }
        @Override public boolean hasGesture() { return original.hasGesture(); }
        @Override public String getMethod() { return original.getMethod(); }
        @Override public Map<String, String> getRequestHeaders() { return original.getRequestHeaders(); }
    }
}
