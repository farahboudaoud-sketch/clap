package fr.clap.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;

/** Widget « À venir » : les prochaines sorties jour par jour, puis « Plus tard », dans une liste qui défile. */
public class ClapVenirWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context, id));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.venir_list);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ClapVenirWidget.class));
        if (ids == null || ids.length == 0) return;
        for (int id : ids) manager.updateAppWidget(id, build(context, id));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.venir_list);
    }

    static RemoteViews build(Context context, int widgetId) {
        SharedPreferences p = context.getSharedPreferences(ClapWidget.PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_venir);
        boolean set = p.getBoolean("set", false);
        v.setTextViewText(R.id.venir_count, set ? p.getString("venirResume", "") : context.getString(R.string.widget_open));

        Intent svc = new Intent(context, ClapVenirService.class);
        svc.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        svc.setData(Uri.parse("clap://venir/" + widgetId));
        v.setRemoteAdapter(R.id.venir_list, svc);
        v.setEmptyView(R.id.venir_list, R.id.venir_empty);
        v.setTextViewText(R.id.venir_empty, set ? context.getString(R.string.widget_venir_vide) : context.getString(R.string.widget_open));

        Intent open = new Intent(context, MainActivity.class);
        open.setAction(Intent.ACTION_MAIN);
        open.addCategory(Intent.CATEGORY_LAUNCHER);
        open.putExtra("onglet", "venir");
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        PendingIntent tap = PendingIntent.getActivity(context, 1, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.venir_header, tap);
        v.setOnClickPendingIntent(R.id.venir_empty, tap);
        PendingIntent template = PendingIntent.getActivity(context, 2, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
        v.setPendingIntentTemplate(R.id.venir_list, template);
        return v;
    }
}
