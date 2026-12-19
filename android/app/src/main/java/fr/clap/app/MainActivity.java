package fr.clap.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ClapWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
