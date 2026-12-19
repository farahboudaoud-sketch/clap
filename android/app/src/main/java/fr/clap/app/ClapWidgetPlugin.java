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
        JSArray venir = call.getArray("venir", new JSArray());
        String venirResume = call.getString("venirResume", "");
        Context ctx = getContext();
        ctx.getSharedPreferences(ClapWidget.PREFS, Context.MODE_PRIVATE).edit()
            .putString("list", list.toString())
            .putString("next", next)
            .putString("venir", venir.toString())
            .putString("venirResume", venirResume)
            .putBoolean("set", true)
            .apply();
        ClapWidget.refreshAll(ctx);
        ClapVenirWidget.refreshAll(ctx);
        call.resolve();
    }

    /** Onglet demandé par un widget à l'ouverture de l'appli (« venir »), lu une seule fois. */
    @PluginMethod
    public void tab(PluginCall call) {
        JSObject ret = new JSObject();
        android.app.Activity a = getActivity();
        String t = "";
        if (a != null && a.getIntent() != null) {
            t = a.getIntent().getStringExtra("onglet");
            a.getIntent().removeExtra("onglet");
        }
        ret.put("tab", t == null ? "" : t);
        call.resolve(ret);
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
