package org.feeef.first_page;

import android.content.Context;
import androidx.annotation.NonNull;
import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import io.flutter.embedding.engine.plugins.FlutterPlugin;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;

/** What Google Play kept of the link that led to this install. */
public class FirstPagePlugin implements FlutterPlugin, MethodChannel.MethodCallHandler {
  private MethodChannel channel;
  private Context context;

  @Override
  public void onAttachedToEngine(@NonNull FlutterPluginBinding binding) {
    context = binding.getApplicationContext();
    channel = new MethodChannel(binding.getBinaryMessenger(), "org.feeef/first_page");
    channel.setMethodCallHandler(this);
  }

  @Override
  public void onDetachedFromEngine(@NonNull FlutterPluginBinding binding) {
    channel.setMethodCallHandler(null);
  }

  @Override
  public void onMethodCall(@NonNull MethodCall call, @NonNull MethodChannel.Result result) {
    if (!call.method.equals("read")) {
      result.notImplemented();
      return;
    }
    InstallReferrerClient play = InstallReferrerClient.newBuilder(context).build();
    play.startConnection(new InstallReferrerStateListener() {
      private boolean answered;

      @Override
      public void onInstallReferrerSetupFinished(int code) {
        String link = null;
        try {
          if (code == InstallReferrerClient.InstallReferrerResponse.OK) {
            link = play.getInstallReferrer().getInstallReferrer();
          }
        } catch (Exception gone) {
          // Google Play closed meanwhile: as if there was no link.
        }
        answer(link);
        play.endConnection();
      }

      @Override
      public void onInstallReferrerServiceDisconnected() {
        answer(null);
      }

      private void answer(String link) {
        if (answered) return;
        answered = true;
        result.success(link);
      }
    });
  }
}
