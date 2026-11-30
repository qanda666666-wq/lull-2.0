export class AudioEngine{
  constructor(){this.ctx=null;this.master=null;this.enabled=false;this.nodes=[];this.timer=null;this.level=0}
  async enable(){try{if(!this.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;this.ctx=new C();this.master=this.ctx.createGain();this.master.gain.value=.18;this.master.connect(this.ctx.destination)}if(this.ctx.state==='suspended')await this.ctx.resume();this.enabled=true;this.startDrone();return true}catch{return false}}
  startDrone(){if(!this.ctx||this.drone)return;const ctx=this.ctx;const gain=ctx.createGain();gain.gain.value=.0001;gain.connect(this.master);const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=180;filter.connect(gain);[55,55.7,82.4].forEach((f)=>{const o=ctx.createOscillator();o.type='sine';o.frequency.value=f;o.connect(filter);o.start();this.nodes.push(o)});this.drone=gain}
  setIntensity(value){this.level=Math.max(0,Math.min(1,value));if(this.drone&&this.ctx)this.drone.gain.setTargetAtTime(this.enabled?.025*this.level:.0001,this.ctx.currentTime,.8)}
  pulse(){if(!this.enabled||!this.ctx)return;const t=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type='sine';o.frequency.setValueAtTime(68,t);o.frequency.exponentialRampToValueAtTime(38,t+.22);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.055,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+.32);o.connect(g);g.connect(this.master);o.start(t);o.stop(t+.34)}
  async disable(){this.enabled=false;this.setIntensity(0);if(this.ctx&&this.ctx.state==='running')await this.ctx.suspend()}
  async close(){this.enabled=false;this.nodes.forEach(n=>{try{n.stop()}catch{}});this.nodes=[];if(this.ctx){await this.ctx.close().catch(()=>{});this.ctx=null}this.drone=null}
}
