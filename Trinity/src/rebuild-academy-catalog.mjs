// Port of the four reviewed staging curriculum manifests, no staging receipt/routes.
import robotics from '../config/edu-curriculum.json' with {type:'json'};
import scripts from '../config/edu-tools-curriculum.json' with {type:'json'};
import biomed from '../config/edu-ai-biomed-curriculum.json' with {type:'json'};
import space from '../config/edu-fusion-space.json' with {type:'json'};
const groups=[{track:'Robotics, systems and applications',config:robotics},{track:'Scripts, connectors and tools',config:scripts},{track:'AI diversity and evidence literacy',config:biomed},{track:'Fusion and space concepts',config:space}];
export function consolidateRebuildAcademy(input){
 if(!Array.isArray(input)||input.length!==4)throw Error('academy-catalog-invalid');
 const ids=new Set(),out=[];
 for(const {track,config} of input){
 if(typeof track!=='string'||!Array.isArray(config?.lessons)||config.lessons.length!==12)throw Error('academy-catalog-invalid');
 for(const l of config.lessons){
 const title=l.title??l.titleSk,minutes=l.duration_min??l.minutes;
 if(!/^[A-Z][A-Z0-9-]{1,15}$/.test(l.id)||ids.has(l.id)||typeof title!=='string'||minutes!==10)throw Error('academy-catalog-invalid');
 ids.add(l.id);out.push({id:l.id,track,title,minutes,scope:l.scope??l.allowed??'offline conceptual education; no physical operation',objective:l.objective??l.objectiveSk??l.gate,exercise:l.exercise??l.exerciseSk??l.artifact,evidence:l.evidence_required??l.evidenceRequiredSk??l.artifact});
 }
 }
 return out;
}
const plans=Object.freeze(consolidateRebuildAcademy(groups));
export function rebuildAcademyCatalog(){
 return {scope:'canonical-educational-selection-only',planned_count:48,planned_minutes:480,verified_local_count:0,verified_live_count:0,completed_count:0,lessons:structuredClone(plans).map(x=>({...x,state:'not_started',execution_available:false}))};
}
export function eduReply(command){
 const match=/^\/academy edu(?:\s+(.*))?$/i.exec(command.trim());
 if(!match)return null;
 const id=(match[1]??'').trim().toUpperCase(),catalog=rebuildAcademyCatalog();
 const result=(text,data={})=>({text,source:{kind:'academy-edu-selection',...data},actionReceipts:[]});
 if(!id)return result('Four EDU tracks, 48 planned lessons / 480 minutes; no verified local or live completion.\n'+catalog.lessons.map(l=>'/academy edu '+l.id+' — '+l.title).join('\n'));
 const lesson=catalog.lessons.find(x=>x.id===id);
 if(!lesson)return result('Unknown lesson. Use /academy edu.');
 return result(lesson.title+' · '+lesson.minutes+' min\nScope: '+lesson.scope+'\nObjective: '+lesson.objective+'\nExercise: '+lesson.exercise+'\nEvidence: '+[].concat(lesson.evidence).join('; ')+'\nSelection only; no verified completion.',{lesson});
}
