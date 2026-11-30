const KEY='lull2-session-v1';
const fresh=()=>({started:false,visitedArchive:false,ended:false,choice:null,ending:null,hiddenFound:false,language:null,reduceEffects:false});
export function loadMemory(){try{return {...fresh(),...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{return fresh()}}
export function saveMemory(data){try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}}
export function clearMemory(){try{localStorage.removeItem(KEY)}catch{}}
