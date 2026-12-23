package com.cocos.game;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;

import com.cocos.lib.GlobalObject;

public final class Haptics {
    private static final long[][] TIMES = {
        {0, 10},
        {0, 22},
        {0, 24, 50, 24},
        {0, 20, 70, 26, 70, 60},
    };
    private static final int[][] LEVELS = {
        {0, 60},
        {0, 150},
        {0, 120, 0, 120},
        {0, 90, 0, 140, 0, 220},
    };

    private Haptics() {
    }

    public static void play(int kind) {
        Context context = GlobalObject.getContext();
        if (context == null || kind < 0 || kind >= TIMES.length) return;
        Vibrator vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator == null || !vibrator.hasVibrator()) return;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            vibrator.vibrate(TIMES[kind], -1);
        } else if (vibrator.hasAmplitudeControl()) {
            vibrator.vibrate(VibrationEffect.createWaveform(TIMES[kind], LEVELS[kind], -1));
        } else {
            vibrator.vibrate(VibrationEffect.createWaveform(TIMES[kind], -1));
        }
    }
}
