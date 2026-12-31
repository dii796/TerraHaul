package in.terrahaul.pinecut4;
import android.app.Activity;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.*;
public final class Game extends Activity {
 private WebView view;
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  view=new WebView(this);
  setContentView(view);
  WebSettings settings=view.getSettings();
  settings.setJavaScriptEnabled(true);
  settings.setDomStorageEnabled(true);
  settings.setBlockNetworkLoads(true);
  settings.setAllowContentAccess(false);
  settings.setAllowFileAccess(false);
  settings.setAllowFileAccessFromFileURLs(false);
  settings.setAllowUniversalAccessFromFileURLs(false);
  settings.setSupportZoom(false);
  view.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView w,String url){return true;}
  });
  view.loadUrl("file:///android_asset/index.html");
 }
 @Override public void onWindowFocusChanged(boolean focus){
  super.onWindowFocusChanged(focus);
  if(focus)getWindow().getDecorView().setSystemUiVisibility(5894);
 }
 @Override protected void onPause(){view.onPause();super.onPause();}
 @Override protected void onResume(){super.onResume();view.onResume();}
 @Override public void onBackPressed(){view.loadUrl("javascript:document.getElementById('pause').click()");}
}
