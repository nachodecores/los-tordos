export function dispatchHeaderState(current,scrollY,{gestureLocked=false,canExpand=true}={}) {
 if(gestureLocked)return current;
 if(scrollY>8)return 1;
 if(scrollY<=1&&canExpand)return 0;
 return current;
}
