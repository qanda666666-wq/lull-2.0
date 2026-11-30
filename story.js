export class StoryController{
 constructor({onState,onWhisper,onToast}){this.progress=0;this.stage='normal';this.onState=onState;this.onWhisper=onWhisper;this.onToast=onToast;this.archiveOpened=false;this.choice=null;this.ending=null}
 update(progress){this.progress=progress;let next='normal';if(progress>.23)next='uneasy';if(progress>.48)next='watched';if(progress>.9)next='final';if(next!==this.stage){this.stage=next;this.onState(next)}const lines=[.31,.43,.56,.68,.79];document.querySelectorAll('.descent-line').forEach((el)=>{const threshold=Number(el.dataset.stage);el.classList.toggle('visible',progress>lines[threshold-1])});}
 openArchive(){if(this.archiveOpened)return;this.archiveOpened=true;document.querySelector('#archive').hidden=false;document.querySelector('#archive').scrollIntoView({behavior:'smooth',block:'center'});this.onToast('toastArchive');this.onWhisper('03:17 — a second presence was recorded.')}
 choose(choice){this.choice=choice;if(choice==='leave'){this.ending='A';this.onToast('toastLeaving')}else{this.ending='B';this.onToast('toastStay');this.onWhisper('It has learned the shape of your attention.')}return this.ending}
 reveal(){this.ending=this.choice==='stay'?'C':'A';this.onState('final');return this.ending}
}
