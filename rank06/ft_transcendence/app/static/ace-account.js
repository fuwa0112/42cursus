async function accountPost(url,body){
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!response.ok)throw new Error('記録を扱えませんでした。ログイン状態を確認して、もう一度お試しください。');
  return response.json();
}
globalThis.AceAccount={
  open:campus=>accountPost('/api/ace/start',{campus,rules_version:2}),
  finish:(id,choices)=>accountPost('/api/ace/'+id+'/finish',{choices})
};
