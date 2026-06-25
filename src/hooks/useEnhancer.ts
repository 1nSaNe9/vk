import { useState, useEffect, useRef, useCallback } from 'react';
import { getEnhancerAPI } from '../utils/enhancerAPI';
import type { TaskProgress, EnhancementResult, ImageInfo } from '../types';

export interface EnhancerState {
  taskId: string | null;
  progress: TaskProgress | null;
  result: EnhancementResult | null;
}

export function useEnhancer() {
  const [state, setState] = useState<EnhancerState>({
    taskId: null,
    progress: null,
    result: null,
  });

  // Keep taskId in a ref so the progress callback always sees the latest value
  // without needing to re-subscribe every time taskId changes
  const taskIdRef = useRef<string | null>(null);
  const apiRef    = useRef(getEnhancerAPI());

  useEffect(() => {
    const api = apiRef.current;
    const unsub = api.onProgress((p) => {
      console.log('[useEnhancer] progress:', p.status, p.progress, '| taskId match:', taskIdRef.current === p.taskId);

      // Accept the event if taskIds match OR if we have no taskId yet (race window)
      if (taskIdRef.current !== null && taskIdRef.current !== p.taskId) return;

      setState(s => {
        const next: EnhancerState = { ...s, progress: p };
        if (p.status === 'done') {
          next.result = api.getResult(p.taskId);
        }
        return next;
      });
    });
    return unsub;
  }, []); // subscribe once — ref keeps us in sync

  const enhance = useCallback(async (info: ImageInfo) => {
    const api = apiRef.current;

    // Reset state
    taskIdRef.current = null;
    setState({ taskId: null, progress: null, result: null });

    // enqueue() emits 'queued' immediately — the listener above will catch it
    // because taskIdRef.current is null (match-all window)
    const taskId = await api.enqueue(info);

    taskIdRef.current = taskId;
    setState(s => ({ ...s, taskId }));
  }, []);

  const cancel = useCallback(() => {
    if (taskIdRef.current) apiRef.current.cancel(taskIdRef.current);
  }, []);

  const reset = useCallback(() => {
    taskIdRef.current = null;
    setState({ taskId: null, progress: null, result: null });
  }, []);

  return { state, enhance, cancel, reset };
}
