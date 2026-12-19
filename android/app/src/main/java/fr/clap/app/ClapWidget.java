package fr.clap.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widget « À regarder » : liste qui défile des prochains épisodes, avec une coche pour les marquer vus sans ouvrir l'appli, et la prochaine sortie. */
public class ClapWidget extends AppWidgetProvider {

    static final String PREFS = "clap_widget";
    static final String ACTION_SEEN = "fr.clap.app.SEEN";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context, id));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (!ACTION_SEEN.equals(intent.getAction())) return;
        String showId = intent.getStringExtra("id");
        if (showId == null) return;
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray list = new JSONArray(p.getString("list", "[]"));
            JSONArray kept = new JSONArray();
            String ep = "";
            for (int i = 0; i < list.length(); i++) {
                JSONObject o = list.getJSONObject(i);
                if (showId.equals(o.optString("id"))) ep = o.optString("key");
                else kept.put(o);
            }
            JSONArray pending = new JSONArray(p.getString("pending", "[]"));
            JSONObject done = new JSONObject();
            done.put("id", showId);
            done.put("key", ep);
            done.put("t", System.currentTimeMillis());
            pending.put(done);
            p.edit().putString("list", kept.toString()).putString("pending", pending.toString()).apply();
        } catch (Exception ignored) { }
        refreshAll(context);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ClapWidget.class));
        if (ids == null || ids.length == 0) return;
        for (int id : ids) manager.updateAppWidget(id, build(context, id));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list);
    }

    static RemoteViews build(Context context, int widgetId) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_clap);
        boolean set = p.getBoolean("set", false);
        int n;
        try { n = new JSONArray(p.getString("list", "[]")).length(); } catch (Exception e) { n = 0; }

        if (!set) v.setTextViewText(R.id.widget_count, "Ouvre l’appli");
        else if (n == 0) v.setTextViewText(R.id.widget_count, "Tu es à jour");
        else v.setTextViewText(R.id.widget_count, n + (n > 1 ? " séries en cours" : " série en cours"));

        // Liste qui défile, remplie par ClapWidgetService
        Intent svc = new Intent(context, ClapWidgetService.class);
        svc.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        svc.setData(Uri.parse("clap://widget/" + widgetId));
        v.setRemoteAdapter(R.id.widget_list, svc);
        v.setEmptyView(R.id.widget_list, R.id.widget_empty);
        v.setTextViewText(R.id.widget_empty, set ? context.getString(R.string.widget_rest) : context.getString(R.string.widget_open));

        // Une seule intention « vu » pour toutes les lignes ; chaque coche y ajoute l'identifiant de sa série
        Intent seen = new Intent(context, ClapWidget.class);
        seen.setAction(ACTION_SEEN);
        PendingIntent template = PendingIntent.getBroadcast(context, 7, seen,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
        v.setPendingIntentTemplate(R.id.widget_list, template);

        String next = p.getString("next", "");
        v.setViewVisibility(R.id.widget_next, next.isEmpty() ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.widget_next, next);

        Intent open = new Intent(context, MainActivity.class);
        open.setAction(Intent.ACTION_MAIN);
        open.addCategory(Intent.CATEGORY_LAUNCHER);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_header, tap);
        v.setOnClickPendingIntent(R.id.widget_empty, tap);
        v.setOnClickPendingIntent(R.id.widget_next, tap);
        return v;
    }
}
