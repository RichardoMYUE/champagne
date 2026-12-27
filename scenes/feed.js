// 刷到时的第一屏：直接就是这座塔，点哪只碎哪只
export const createScene = stage => ({ onPointer: (t, x, y, e) => stage.pointer(t, x, y, e), update: dt => stage.update(dt), cancel: () => stage.cancel() });
