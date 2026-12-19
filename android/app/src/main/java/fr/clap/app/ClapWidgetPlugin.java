package fr.clap.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Pont entre l'appli et le widget : épisodes à regarder envoyés au widget, épisodes cochés depuis le widget récupérés par l'appli. */
@CapacitorPlugin(name = "ClapWidget")
public class ClapWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        JSArray list = call.getArray("list", new JSArray());
        String next = call.getString("next", "");
        Context ctx = getContext();
        ctx.getSharedPreferences(ClapWidget.PREFS, Context.MODE_PRIVATE).edit()
            .putString("list", list.toString())
            .putString("next", next)
            .putBoolean("set", true)
            .apply();
        ClapWidget.refreshAll(ctx);
        call.resolve();
    }

    @PluginMethod
    public void consume(PluginCall call) {
        SharedPreferences p = getContext().getSharedPreferences(ClapWidget.PREFS, Context.MODE_PRIVATE);
        String pending = p.getString("pending", "[]");
        p.edit().putString("pending", "[]").apply();
        JSObject ret = new JSObject();
        try { ret.put("done", new JSArray(pending)); } catch (Exception e) { ret.put("done", new JSArray()); }
        call.resolve(ret);
    }
}
