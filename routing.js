// A local, predictable choice. This module is shared with the browser so
// users can inspect or override the selected build before any model call.
export function selectProject(brief){
 if(/\b(?:accounts?|authenticat\w+|passwords?|private|sign[- ]?in|log[- ]?ins?|workflow|stages|statuses|kanban|customer management|crm|support tickets?)\b|\bfrom [^.;]{1,32} to [^.;]{1,32} to /i.test(brief))
 return {kind:'Desk',reason:'Private records or a multi-stage workflow need accounts and a database.'}
 if(/\b(?:offline|installable|pwa|progressive web app)\b/i.test(brief))
 return {kind:'PWA',reason:'An offline guide needs a service worker and app manifest.'}
 if(/\b(?:task list|to[- ]?do|checklist|complete tasks|daily tasks)\b/i.test(brief))
 return {kind:'Tasks',reason:'A simple checklist can use a local task list.'}
 if(/\b(?:inventory|stock|track(?:er)?|manage records|catalog(?:ue)?|searchable records|fields|booking log|database)\b/i.test(brief))
 return {kind:'Records',reason:'Structured records need a searchable local collection.'}
 return {kind:'Website',reason:'A public-facing information page can use static HTML and CSS.'}
}
