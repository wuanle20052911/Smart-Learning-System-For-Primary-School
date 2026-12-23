import React from 'react';
import { questionTypeLabel } from './questionTypes';

function EditableQuestion({
  item,
  index,
  isSaved,
  onUpdate,
  onUpdateOption,
  onUpdateMatchingPair,
  onUpdateMatchingAnswer,
  onRemove,
  onSave
}) {
  return <article className="editable-question">
    <div className="editable-question-head"><b>Câu {index + 1} · {questionTypeLabel(item.type)}</b><button type="button" onClick={onRemove}>Xóa</button></div>
    <textarea value={item.question} onChange={(event) => onUpdate('question', event.target.value)} rows="2" />
    {item.type === 'matching' ? item.options.map((pair, pairIndex) => <div className="editable-matching-pair" key={pairIndex}>
      <input aria-label={`Vế trái ${pairIndex + 1}`} value={pair.left} onChange={(event) => onUpdateMatchingPair(pairIndex, 'left', event.target.value)} placeholder="Vế trái" />
      <input aria-label={`Vế phải ${pairIndex + 1}`} value={pair.right} onChange={(event) => onUpdateMatchingPair(pairIndex, 'right', event.target.value)} placeholder="Vế phải" />
      <select aria-label={`Đáp án cho vế trái ${pairIndex + 1}`} value={item.answer[pairIndex]} onChange={(event) => onUpdateMatchingAnswer(pairIndex, event.target.value)}>
        {item.options.map((choice, choiceIndex) => <option value={choiceIndex} key={choiceIndex}>{choice.right || `Vế phải ${choiceIndex + 1}`}</option>)}
      </select>
    </div>) : item.type === 'fill-blank' || item.type === 'short-answer' ? <label className="editable-answer-label">Đáp án<input value={item.answer} onChange={(event) => onUpdate('answer', event.target.value)} /></label> : item.options.map((option, optionIndex) => <label key={optionIndex}>
      <span>{String.fromCharCode(65 + optionIndex)}</span>
      <input value={option} readOnly={item.type === 'true-false'} onChange={(event) => onUpdateOption(optionIndex, event.target.value)} />
      <input className="answer-radio" type="radio" checked={item.answer === optionIndex} onChange={() => onUpdate('answer', optionIndex)} />
    </label>)}
    <input value={item.explanation || ''} onChange={(event) => onUpdate('explanation', event.target.value)} placeholder="Giải thích đáp án (không bắt buộc)" />
    <button className="secondary-studio" type="button" onClick={onSave} disabled={isSaved}>{isSaved ? '✓ Đã lưu ngân hàng' : '＋ Lưu vào ngân hàng câu hỏi'}</button>
  </article>;
}

function GeneratedCandidate({ item, busy, onKeep, onRegenerate, onDiscard }) {
  return <article className="generated-candidate">
    <div className="generated-candidate-head">
      <b>Câu mới · {questionTypeLabel(item.type)}</b>
    </div>
    <p className="generated-candidate-question">{item.question}</p>
    {item.type === 'matching' ? <ul className="generated-candidate-answers">
      {item.options.map((pair, pairIndex) => <li key={pairIndex}>{pair.left} <span>→</span> {item.options[item.answer[pairIndex]]?.right}</li>)}
    </ul> : item.type === 'fill-blank' || item.type === 'short-answer' ? <p className="generated-candidate-answer"><b>Đáp án:</b> {item.answer}</p> : <ul className="generated-candidate-answers">
      {item.options.map((option, optionIndex) => <li className={item.answer === optionIndex ? 'correct' : ''} key={optionIndex}>
        {String.fromCharCode(65 + optionIndex)}. {option}{item.answer === optionIndex ? ' ✓' : ''}
      </li>)}
    </ul>}
    {item.explanation && <p className="generated-candidate-explanation">{item.explanation}</p>}
    <div className="generated-candidate-actions">
      <button type="button" className="teacher-create" onClick={onKeep} disabled={busy}>＋ Đưa vào hàng chờ</button>
      <button type="button" className="secondary-studio" onClick={onRegenerate} disabled={busy}>↻ Tạo câu khác</button>
      <button type="button" className="candidate-discard" onClick={onDiscard} disabled={busy}>Bỏ câu</button>
    </div>
  </article>;
}

export default function AssignmentQuestionReview({
  title,
  classId,
  classes,
  targetStudentId,
  classStudents,
  studentsLoading,
  learningGoal,
  personalizedLessons,
  generationDifficulty,
  personalizedBusy,
  dueAt,
  questions,
  generatedCandidates,
  savedQuestionIndexes,
  busy,
  published,
  onTitleChange,
  onClassChange,
  onTargetStudentChange,
  onBuildPersonalizedDraft,
  onDifficultyChange,
  onDueAtChange,
  onUpdateQuestion,
  onUpdateOption,
  onUpdateMatchingPair,
  onUpdateMatchingAnswer,
  onRemoveQuestion,
  onKeepCandidate,
  onRegenerateCandidate,
  onDiscardCandidate,
  onSaveQuestion,
  onAddQuestion,
  onPublish
}) {
  return <section className="teacher-card studio-review">
    <div className="studio-review-head">
      <div className="studio-review-title"><h3>2. Kiểm tra và chỉnh sửa</h3><small>{questions.length ? `${questions.length} câu trong hàng chờ` : 'Hàng chờ chưa có câu'}</small></div>
      <div className="studio-assignment-fields">
        <label>Tên bài tập<input value={title} onChange={(event) => onTitleChange(event.target.value)} placeholder="Nhập tên bài tập" /></label>
        <label>Lớp được giao<select value={classId} onChange={(event) => onClassChange(event.target.value)}><option value="">Chọn lớp</option>{classes.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.grade}</option>)}</select></label>
        <label>Người nhận<select value={targetStudentId} onChange={(event) => onTargetStudentChange(event.target.value)} disabled={!classId || studentsLoading}><option value="">{classId ? 'Cả lớp' : 'Chọn lớp trước'}</option>{classStudents.map((student) => <option value={student.id || student.student_id} key={student.id || student.student_id}>{student.full_name || student.email}</option>)}</select></label>
        {targetStudentId && <section className="personalized-draft-controls">
          <p>Hệ thống tìm các bài có độ chính xác dưới 70%, rồi chọn tối đa 10 câu tương ứng từ ngân hàng câu hỏi.</p>
          <button type="button" className="teacher-create" onClick={onBuildPersonalizedDraft} disabled={personalizedBusy}>{personalizedBusy ? 'Đang phân tích kết quả...' : '✦ Phân tích & lấy câu từ ngân hàng'}</button>
          {personalizedLessons.length > 0 && <ul>{personalizedLessons.map((lesson) => <li key={lesson.lesson_id}>{lesson.lesson_title} · đúng {lesson.accuracy}% · {lesson.bankQuestionCount} câu trong ngân hàng</li>)}</ul>}
          {learningGoal && <small>Bài tập chỉ hiển thị với học sinh được chọn.</small>}
        </section>}
        {!targetStudentId && <label>Mức độ<select value={generationDifficulty} onChange={(event) => onDifficultyChange(event.target.value)}><option value="basic">Cơ bản</option><option value="balanced">Vừa sức</option><option value="application">Vận dụng</option></select></label>}
        <label className="assignment-deadline">Hạn nộp<input type="datetime-local" value={dueAt} onChange={(event) => onDueAtChange(event.target.value)} /><small>Để trống nếu không đặt hạn.</small></label>
      </div>
    </div>
    {generatedCandidates.length > 0 && <section className="generated-candidate-section">
      <div className="generated-candidate-section-head">
        <h4>Câu hỏi mới tạo</h4>
        <small>{generatedCandidates.length} câu đang chờ chọn</small>
      </div>
      <p>Giữ câu bạn ưng vào hàng chờ, hoặc tạo câu khác thay cho câu chưa phù hợp.</p>
      {generatedCandidates.map((item, index) => <GeneratedCandidate
        key={`${item.question}-${index}`}
        item={item}
        busy={busy}
        onKeep={() => onKeepCandidate(index)}
        onRegenerate={() => onRegenerateCandidate(index)}
        onDiscard={() => onDiscardCandidate(index)}
      />)}
    </section>}
    <div className="queue-section-head">
      <h4>Hàng chờ bài tập</h4>
      <small>{questions.length} câu đã chọn</small>
    </div>
    {questions.length ? questions.map((item, index) => <EditableQuestion
      key={index}
      item={item}
      index={index}
      isSaved={savedQuestionIndexes.includes(index)}
      onUpdate={(key, value) => onUpdateQuestion(index, key, value)}
      onUpdateOption={(optionIndex, value) => onUpdateOption(index, optionIndex, value)}
      onUpdateMatchingPair={(pairIndex, key, value) => onUpdateMatchingPair(index, pairIndex, key, value)}
      onUpdateMatchingAnswer={(pairIndex, value) => onUpdateMatchingAnswer(index, pairIndex, value)}
      onRemove={() => onRemoveQuestion(index)}
      onSave={() => onSaveQuestion(item, index)}
    />) : <div className="studio-empty">Chọn “Đưa vào hàng chờ” ở câu hỏi phía trên để thêm vào bài tập.</div>}
    <div className="studio-actions">
      <button className="secondary-studio" type="button" onClick={onAddQuestion}>+ Thêm câu hỏi</button>
      <button className="teacher-create" type="button" onClick={onPublish} disabled={busy || published}>{published ? '✓ Đã xuất bản' : targetStudentId ? 'Xuất bản bài tập cá nhân' : 'Xuất bản cho cả lớp'}</button>
    </div>
  </section>;
}
