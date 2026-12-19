package fr.clap.app;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;

/** Fournit les lignes de la liste du widget, lues dans les préférences remplies par l'appli. */
public class ClapWidgetService extends RemoteViewsService {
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
                list = new JSONArray(context.getSharedPreferences(ClapWidget.PREFS, Context.MODE_PRIVATE).getString("list", "[]"));
            } catch (Exception e) { list = new JSONArray(); }
        }

        @Override public int getCount() { return list.length(); }

        @Override
        public RemoteViews getViewAt(int position) {
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_row);
            JSONObject o = list.optJSONObject(position);
            if (o == null) return row;
            row.setTextViewText(R.id.row_name, o.optString("name"));
            row.setTextViewText(R.id.row_ep, o.optString("ep"));
            Intent fill = new Intent();
            fill.putExtra("id", o.optString("id"));
            row.setOnClickFillInIntent(R.id.row_check, fill);
            return row;
        }

        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int position) {
            JSONObject o = list.optJSONObject(position);
            try { return o == null ? position : Long.parseLong(o.optString("id")); } catch (Exception e) { return position; }
        }
        @Override public boolean hasStableIds() { return true; }
    }
}
