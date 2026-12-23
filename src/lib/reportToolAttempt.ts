// Ownership ends on cancellation/exit even if the transport ignores abort.
export function createReportToolAttempts(){
 const active=new Map<string,AbortController>();
 return {begin(key:string){if(active.has(key))return null;const controller=new AbortController();active.set(key,controller);const current=()=>active.get(key)===controller&&!controller.signal.aborted;return{signal:controller.signal,current,finish(){if(!current())return false;active.delete(key);return true;}};},
 signal(key:string){return active.get(key)?.signal;},cancel(key:string,expected?:AbortSignal){const controller=active.get(key);if(!controller||(expected&&controller.signal!==expected))return false;controller.abort();active.delete(key);return true;},cancelAll(){for(const c of active.values())c.abort();active.clear();}};
}
