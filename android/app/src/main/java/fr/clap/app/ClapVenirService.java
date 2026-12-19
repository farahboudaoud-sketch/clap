package fr.clap.app;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;

/** Lignes du widget « À venir » : des titres de jour et des sorties. */
public class ClapVenirService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Lignes(getApplicationContext());
    }

    static class Lignes implements RemoteViewsFactory {
        private final Context context;
        private JSONArray list = new JSONArray();

        Lignes(Context context) { this.context = context; }

        @Override public void onCreate() { }
        @Override public void onDestroy() { }

        @Override
        public void onDataSetChanged() {
            try {
                list = new JSONArray(context.getSharedPreferences(ClapWidget.PREFS, Context.MODE_PRIVATE).getString("venir", "[]"));
            } catch (Exception e) { list = new JSONArray(); }
        }

        @Override public int getCount() { return list.length(); }

        @Override
        public RemoteViews getViewAt(int position) {
            JSONObject o = list.optJSONObject(position);
            if (o == null) return new RemoteViews(context.getPackageName(), R.layout.widget_venir_row);
            RemoteViews row;
            if ("jour".equals(o.optString("type"))) {
                row = new RemoteViews(context.getPackageName(), R.layout.widget_venir_jour);
                row.setTextViewText(R.id.jour_titre, o.optString("titre"));
                row.setTextViewText(R.id.jour_date, o.optString("date"));
                row.setTextColor(R.id.jour_titre, o.optBoolean("auj") ? 0xFFF5C518 : 0xFFF1F2F3);
            } else {
                row = new RemoteViews(context.getPackageName(), R.layout.widget_venir_row);
                row.setTextViewText(R.id.venir_name, o.optString("name"));
                row.setTextViewText(R.id.venir_ep, o.optString("ep"));
                String cote = o.optString("cote");
                row.setTextViewText(R.id.venir_cote, cote);
                row.setViewVisibility(R.id.venir_cote, cote.isEmpty() ? View.GONE : View.VISIBLE);
            }
            row.setOnClickFillInIntent(R.id.ligne, new Intent());
            return row;
        }

        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
    }
}
