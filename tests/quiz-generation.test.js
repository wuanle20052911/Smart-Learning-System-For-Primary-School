const test=require('node:test');const assert=require('node:assert/strict');
const {validateInput,normalizeQuestion,generateQuiz}=require('../services/quizGeneration');
const material='Cộng hai phân số cùng mẫu số: cộng tử số, giữ nguyên mẫu số; ví dụ 1/5 + 2/5 = 3/5. Rút gọn khi cần.';
const q=(name='Tính kết quả của phép cộng 1/5 + 3/5.')=>({type:'multiple-choice',question:name,options:['1/5','2/5','3/5','4/5'],correctIndex:3,explanation:'Cộng tử số 1 + 3 = 4, giữ mẫu số 5 nên kết quả là 4/5.'});
function geminiResponse(value, usageMetadata={promptTokenCount:10,candidatesTokenCount:5}) {
 return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:typeof value==='string'?value:JSON.stringify(value)}]}}],usageMetadata})};
}
function geminiError(status,message) {
 return {ok:false,status,json:async()=>({error:{message}})};
}
test('quiz input requires source, validates bounds and supports legacy source extraction',()=>{
 assert.throws(()=>validateInput({material:'ngắn'}));assert.throws(()=>validateInput({material,questionCount:11}));
 assert.throws(()=>validateInput({material,questionType:'essay'}));
 for(const questionType of ['true-false','fill-blank','short-answer','matching']) assert.equal(validateInput({material,questionType}).type,questionType);
 assert.throws(()=>validateInput({material,grade:9}));
 assert.equal(validateInput({userPrompt:`Nguồn """${material}"""`}).material,material);
});
test('Gemini quiz generation requires a server API key and reports authentication errors',async()=>{
 let called=false;
 await assert.rejects(generateQuiz(validateInput({material,questionCount:1}),{
  apiKey:'',fetchImpl:async()=>{called=true;}
 }),/GEMINI_API_KEY/);
 assert.equal(called,false);
 const fetchImpl=async(url,options)=>{
  assert.match(url,/gemini-custom:generateContent$/);
  assert.equal(options.headers['x-goog-api-key'],'dummy-test-key');
  assert.equal(url.includes('dummy-test-key'),false);
  return {ok:false,status:403,json:async()=>({})};
 };
 await assert.rejects(generateQuiz(validateInput({material,questionCount:1}),{
  apiKey:'dummy-test-key',model:'gemini-custom',fetchImpl
 }),/Gemini trả lỗi 403.*GEMINI_API_KEY/);
});
test('Gemini 503 is retried and temporary outages recover without changing providers',async()=>{
 let calls=0;const delays=[];
 const fetchImpl=async(url,options)=>{
  if(++calls===1)return geminiError(503,'The model is temporarily overloaded.');
  const body=JSON.parse(options.body);
  const value=body.generationConfig.responseJsonSchema.properties.questions
   ? {questions:[q()]}
   : {reviews:[{index:0,approved:true,reason:'Đáp án đã được kiểm tra.'}]};
  return geminiResponse(value);
 };
 const result=await generateQuiz(validateInput({material,questionCount:1}),{
  apiKey:'test-gemini-key',fetchImpl,sleepImpl:async ms=>delays.push(ms)
 });
 assert.equal(result.questions.length,1);assert.equal(calls,3);assert.deepEqual(delays,[500]);
});
test('Gemini 503 retries are bounded and preserve the API error detail',async()=>{
 let calls=0;const delays=[];
 await assert.rejects(generateQuiz(validateInput({material,questionCount:1}),{
  apiKey:'test-gemini-key',
  fetchImpl:async()=>{calls++;return geminiError(503,'Service temporarily overloaded.');},
  sleepImpl:async ms=>delays.push(ms)
 }),error=>error.statusCode===503 && /503.*Service temporarily overloaded.*2 lần thử lại/.test(error.message));
 assert.equal(calls,3);assert.deepEqual(delays,[500,1000]);
});
test('question gate rejects duplicate/empty options, fabricated index and wrong requested type',()=>{
 assert.ok(normalizeQuestion(q(),'multiple-choice'));
 assert.equal(normalizeQuestion({...q(),options:['1/5',' 1/5 ','3/5','4/5']},'multiple-choice'),null);
 assert.equal(normalizeQuestion({...q(),options:['','2','3','4']},'multiple-choice'),null);
 assert.equal(normalizeQuestion({...q(),correctIndex:undefined,answer:null},'multiple-choice'),null);
 assert.equal(normalizeQuestion(q(),'true-false'),null);
 assert.equal(normalizeQuestion({type:'matching'},'matching'),null);
 assert.equal(normalizeQuestion({type:'fill-blank'},'fill-blank'),null);
 assert.equal(normalizeQuestion({type:'short-answer'},'short-answer'),null);
 assert.equal(normalizeQuestion({...q(),explanation:''},'multiple-choice'),null);
});
function mock(responses){let calls=0;return {fetch:async(url,opts)=>{
 assert.match(url,/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-3\.5-flash-lite:generateContent$/);
 assert.equal(opts.headers['x-goog-api-key'],'test-gemini-key');
 const body=JSON.parse(opts.body);assert.equal(body.generationConfig.responseMimeType,'application/json');assert.equal(body.generationConfig.responseJsonSchema.type,'object');
 const value=responses[calls++];if(value===undefined)throw new Error('Unexpected extra model call');
 return geminiResponse(value);
 },count:()=>calls};}
test('independent reviewer filters wrong answers and retry carries feedback, with accurate usage',async()=>{
 const bad=q('Phân số nào trong các đáp án lớn hơn một?');bad.correctIndex=0;
 const good=q();const m=mock([{questions:[bad]},{reviews:[{index:0,approved:false,reason:'Không có phương án nào lớn hơn một.'}]},{questions:[good]},{reviews:[{index:0,approved:true,reason:'Tự cộng 1+3=4, mẫu 5; chỉ đáp án 4/5 đúng.'}]}]);
 let tokens=0;const r=await generateQuiz(validateInput({material,questionCount:1}),{fetchImpl:m.fetch,apiKey:'test-gemini-key',onUsage:x=>tokens+=x.promptTokens});
 assert.equal(r.questions.length,1);assert.equal(r.questions[0].question,good.question);assert.equal(r.attempts,2);assert.equal(tokens,40);
});
test('missing or duplicate review cannot approve a question; malformed JSON has bounded retries',async()=>{
 const m=mock([{questions:[q()]},{reviews:[]},{questions:[q()]},{reviews:[{index:0,approved:true,reason:'Đúng'},{index:0,approved:true,reason:'Đúng'}]},{questions:[q()]},{reviews:[]}]);
 await assert.rejects(generateQuiz(validateInput({material,questionCount:1}),{fetchImpl:m.fetch,apiKey:'test-gemini-key'}),/chưa tạo được/);
 assert.equal(m.count(),6);
 const bad=mock(['invalid','invalid','invalid']);await assert.rejects(generateQuiz(validateInput({material,questionCount:1}),{fetchImpl:bad.fetch,apiKey:'test-gemini-key'}),/chưa tạo được/);assert.equal(bad.count(),3);
});
test('partial result is explicit and never filled with made-up sample questions',async()=>{
 const m=mock([{questions:[q()]},{reviews:[{index:0,approved:true,reason:'Phép tính và đáp án đều đúng.'}]},{questions:[]},{questions:[]}]);
 const r=await generateQuiz(validateInput({material,questionCount:2}),{fetchImpl:m.fetch,apiKey:'test-gemini-key'});assert.equal(r.partial,true);assert.equal(r.questions.length,1);assert.equal(r.requestedCount,2);
});

test('equivalent fractional distractors cannot create two correct answers',()=>{
 const item={...q(),options:['1/2','2/4','3/4','1/4']};
 assert.equal(normalizeQuestion(item,'multiple-choice'),null);
});
test('shuffling preserves the correct answer and its editor index',()=>{
 const {shuffleChoices}=require('../services/quizGeneration');
 const item=q();const shuffled=shuffleChoices(item,()=>0);
 assert.equal(shuffled.options[shuffled.correctIndex],item.options[item.correctIndex]);
 assert.equal(shuffled.answer,shuffled.correctIndex);assert.notDeepEqual(shuffled.options,item.options);
});

test('arithmetic validation rejects wrong numeric keys for generated multiple-choice',()=>{
 const wrong={...q(),correctIndex:0};assert.equal(normalizeQuestion(wrong,'multiple-choice'),null);
});

test('matching must be a bijection and blanks must contain exactly one blank',()=>{
 const matching={type:'matching',question:'Nối các phép tính với kết quả tương ứng.',pairs:[{left:'1+1',right:'3'},{left:'1+2',right:'4'},{left:'2+2',right:'2'}],correctMatches:[2,0,1],explanation:'1+1=2; 1+2=3; 2+2=4.'};
 const result=normalizeQuestion(matching,'matching');
 assert.ok(result);assert.deepEqual(result.options,result.pairs);assert.deepEqual(result.answer,result.correctMatches);
 assert.equal(normalizeQuestion({...matching,correctMatches:[0,0,1]},'matching'),null);
 const blank={type:'fill-blank',question:'Điền kết quả vào chỗ trống: 2 + 3 = ___.',answer:'5',explanation:'Cộng hai số 2 và 3 được tổng bằng 5.'};
 assert.ok(normalizeQuestion(blank,'fill-blank'));assert.equal(normalizeQuestion({...blank,question:'Tính tổng của hai số 2 và 3.'},'fill-blank'),null);
});

test('reversed true-false labels preserve their meaning when normalized',()=>{
 const result=normalizeQuestion({type:'true-false',question:'Phép cộng hai với ba bằng sáu.',options:['Sai','Đúng'],correctIndex:0,explanation:'Hai cộng ba bằng năm, không phải sáu nên mệnh đề sai.'},'true-false');
 assert.deepEqual(result.options,['Đúng','Sai']);assert.equal(result.correctIndex,1);assert.equal(result.answer,1);
});

test('short numerical fraction answers use canonical simplest form',()=>{
 const item={type:'short-answer',question:'Tính tổng của hai phân số 4/7 và 3/7.',answer:'7/7',explanation:'Cộng tử số 4+3=7, giữ mẫu 7, được 7/7=1.'};
 assert.equal(normalizeQuestion(item,'short-answer').answer,'1');
 assert.equal(normalizeQuestion({...item,answer:'5/0'},'short-answer'),null);
});

test('matching keys are recalculated exactly and survive shuffling in editor form',()=>{
 const matching={type:'matching',question:'Nối phép tính với kết quả đúng.',pairs:[{left:'2/9 + 5/9',right:'7/9'},{left:'3/11 + 4/11',right:'7/11'},{left:'6/13 + 2/13',right:'8/13'}],correctMatches:[1,2,0],explanation:'Kết quả được tính theo quy tắc cộng phân số.'};
 const result=normalizeQuestion(matching,'matching');assert.deepEqual(result.correctMatches,[0,1,2]);
 const {shuffleChoices}=require('../services/quizGeneration');const shuffled=shuffleChoices(result,()=>0);
 shuffled.pairs.forEach((pair,i)=>assert.equal(shuffled.options[shuffled.answer[i]].right,result.pairs[i].right));
});

test('exact arithmetic handles fractions and skips unsupported formulas safely',()=>{
 const {calculate,format}=require('../services/quizArithmetic');
 assert.equal(format(calculate('1/2 + 1/3')),'5/6');
 assert.equal(format(calculate('-3 + 2')),'-1');
 assert.equal(calculate('1 : 0'),null);assert.equal(calculate('process.exit()'),null);
});

test('natural Vietnamese sums are checked by arithmetic helper',()=>{
 const {calculate,format}=require('../services/quizArithmetic');assert.equal(format(calculate('Cộng 2/9 và 4/9')),'2/3');
});

test('each question type sends its own generator and reviewer prompts', async () => {
 const {getQuizPrompts, VERSION}=require('../prompts/quiz');
 const fixtures=[
  q(),
  {type:'true-false',question:'Tổng của 12 và 7 bằng 20.',options:['Đúng','Sai'],correctIndex:1,explanation:'12 + 7 = 19, khác 20 nên mệnh đề sai.'},
  {type:'fill-blank',question:'Điền số còn thiếu: ___ + 7 = 19.',answer:'12',explanation:'19 - 7 = 12. Kiểm tra: 12 + 7 = 19.'},
  {type:'short-answer',question:'Tổng của 12 và 7 là bao nhiêu? Chỉ nhập số.',answer:'19',explanation:'Cộng 12 với 7 được 19.'},
  {type:'matching',question:'Nối phép tính với kết quả đúng.',pairs:[{left:'12 + 7',right:'19'},{left:'15 - 6',right:'9'},{left:'4 × 3',right:'12'}],correctMatches:[0,1,2],explanation:'12 + 7 = 19; 15 - 6 = 9; 4 × 3 = 12.'}
 ];
 const sentGenerators=new Set(),sentReviewers=new Set();
 for(const item of fixtures){
  const systems=[];
  const fetchImpl=async(url,opts)=>{
   const body=JSON.parse(opts.body);systems.push(body.systemInstruction.parts[0].text);
   const content=systems.length===1?{questions:[item]}:{reviews:[{index:0,approved:true,reason:'Đã kiểm tra đáp án và giải thích.'}]};
   return geminiResponse(content);
  };
  const result=await generateQuiz(validateInput({material,questionType:item.type,questionCount:1}),{fetchImpl,apiKey:'test-gemini-key'});
  const expected=getQuizPrompts(item.type);
  assert.deepEqual(systems,[expected.generator,expected.reviewer]);
  assert.ok(systems.every(prompt=>prompt.includes(`DẠNG: ${item.type}`)));
  sentGenerators.add(systems[0]);sentReviewers.add(systems[1]);
  assert.equal(result.questions[0].type,item.type);assert.equal(result.promptVersion,VERSION);
 }
 assert.equal(sentGenerators.size,5);assert.equal(sentReviewers.size,5);
 assert.throws(()=>getQuizPrompts('essay'),/không được hỗ trợ/);
 assert.throws(()=>getQuizPrompts('constructor'),/không được hỗ trợ/);
});

test('large quizzes use batches of at most three and retain reviewer checks', async()=>{
 const sizes=[];let batch=[];let serial=0;
 const fetchImpl=async(url,opts)=>{
  const body=JSON.parse(opts.body);
  let value;
  if(body.generationConfig.responseJsonSchema.properties.questions){
   const count=body.generationConfig.responseJsonSchema.properties.questions.maxItems;sizes.push(count);
   batch=Array.from({length:count},()=>q(`Tính kết quả của phép cộng 1/5 + 3/5. Bài số ${++serial}.`));
   value={questions:batch};
  }else value={reviews:batch.map((_,index)=>({index,approved:true,reason:'Đáp án đúng theo phép tính.'}))};
  return geminiResponse(value);
 };
 const result=await generateQuiz(validateInput({material,questionCount:7}),{fetchImpl,apiKey:'test-gemini-key'});
 assert.deepEqual(sizes,[3,3,1]);assert.equal(result.questions.length,7);assert.equal(result.partial,false);
});
function waitForAbort(signal){return new Promise((resolve,reject)=>{
 const abort=()=>reject(new Error('aborted'));
 if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
});}
test('timeout identifies review stage and actual model without approving unchecked questions', async()=>{
 let calls=0;
 const fetchImpl=async(url,opts)=>{
  if(++calls===1)return geminiResponse({questions:[q()]});
  return waitForAbort(opts.signal);
 };
 await assert.rejects(generateQuiz(validateInput({material,questionCount:1}),{fetchImpl,apiKey:'test-gemini-key',timeoutMs:20}),/kiểm tra đáp án.*gemini-3\.5-flash-lite/);
 assert.equal(calls,2);
});
test('later timeout returns only previously reviewed questions as partial result', async()=>{
 let calls=0;
 const fetchImpl=async(url,opts)=>{
  calls++;
  if(calls>2)return waitForAbort(opts.signal);
  const value=calls===1?{questions:[q()]}:{reviews:[{index:0,approved:true,reason:'Đáp án đúng theo phép tính.'}]};
  return geminiResponse(value);
 };
 const result=await generateQuiz(validateInput({material,questionCount:2}),{fetchImpl,apiKey:'test-gemini-key',timeoutMs:20});
 assert.equal(result.partial,true);assert.equal(result.questions.length,1);assert.equal(calls,3);
});
test('generation and review have separate timeout signals',async()=>{
 const signals=[];
 const fetchImpl=async(url,opts)=>{
  signals.push(opts.signal);
  const value=signals.length===2?{questions:[q()]}:{reviews:[{index:0,approved:true,reason:'Đáp án đúng theo phép tính.'}]};
  return geminiResponse(value);
 };
 await generateQuiz(validateInput({material,questionCount:1}),{fetchImpl,apiKey:'test-gemini-key'});
 assert.equal(new Set(signals).size,3);
});

test('truncated model output is retried and never reviewed as a complete batch',async()=>{
 let calls=0;
 const fetchImpl=async(url)=>{
  calls++;
  return {ok:true,json:async()=>({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:JSON.stringify({questions:[q()]})}]}}]})};
 };
 await assert.rejects(generateQuiz(validateInput({material,questionCount:1}),{fetchImpl,apiKey:'test-gemini-key'}),/chưa tạo được/);
 assert.equal(calls,3);
});
