package app.duomani;

import android.content.pm.ActivityInfo;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // tablets rotate freely (the manifest says portrait, for phones)
        if (getResources().getConfiguration().smallestScreenWidthDp >= 600) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        }
        registerPlugin(AppSettingsPlugin.class); // before super, which starts the bridge
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
