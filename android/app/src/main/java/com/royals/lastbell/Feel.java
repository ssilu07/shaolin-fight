package com.royals.lastbell;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/** Blows felt in the hand, each beat with its own strength. The beats come from src/buzz.js. */
@CapacitorPlugin(name = "Feel")
public class Feel extends Plugin {

    /** ms: how long each step lasts; force: 0 to 255 for each. Motors without strength get shorter beats for the weak ones. */
    @PluginMethod
    public void play(PluginCall call) {
        JSArray ms = call.getArray("ms");
        JSArray force = call.getArray("force");
        Vibrator motor = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        if (ms == null || force == null || ms.length() == 0 || ms.length() != force.length() || motor == null || !motor.hasVibrator()) {
            call.resolve();
            return;
        }
        try {
            boolean fine = motor.hasAmplitudeControl();
            long[] times = new long[ms.length()];
            int[] strength = new int[ms.length()];
            long all = 0;
            for (int i = 0; i < times.length; i++) {
                times[i] = Math.max(0, Math.min(1000, ms.getLong(i)));
                strength[i] = Math.max(0, Math.min(255, force.getInt(i)));
                if (!fine && strength[i] > 0) {
                    times[i] = Math.max(8, Math.round(times[i] * (0.4 + 0.6 * strength[i] / 255.0)));
                    strength[i] = VibrationEffect.DEFAULT_AMPLITUDE;
                }
                all += times[i];
            }
            if (all > 0) {
                VibrationEffect effect = VibrationEffect.createWaveform(times, strength, -1);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    motor.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA));
                } else {
                    motor.vibrate(effect, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).build());
                }
            }
            call.resolve();
        } catch (JSONException | IllegalArgumentException e) {
            call.reject("Bad beats", e);
        }
    }
}
