// 详情页：同一座塔，全屏
export const createScene = stage => ({ onPointer: (t, x, y, e) => stage.pointer(t, x, y, e), update: dt => stage.update(dt), cancel: () => stage.cancel() });
