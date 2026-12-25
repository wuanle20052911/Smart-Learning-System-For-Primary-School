import React, { useEffect, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import StoryReader from './StoryReader.jsx';
import { getLessonDescription } from '../../services/learningMaterials.js';
import { getLessonSourceCode, renderDocxHtml } from '../../services/learningMaterials.js';
import LessonMiniGames from './LessonMiniGames.jsx';
import { getLessonGames } from './lessonGames.js';
import { LessonIllustration } from './LessonCatalogIllustrations.jsx';
import {
  LessonContentBottomArt,
  LessonContentHeadingIcon,
  LessonContentSticker,
  LessonDetailCornerArt,
  StoryCornerArt
} from './LessonFrameDecorations.jsx';
import { recordLearningActivity, useLessonViewTracking } from '../../services/learningActivity.js';

function getLessonMaterialEndpoint(lesson) {
  if (lesson.source_path) return `/api/lessons/${lesson.id}/material`;
  const sourceCode = getLessonSourceCode(lesson);
  if (lesson.source_filename && sourceCode) {
    return `/api/lessons/storage-chapters/Chapter${sourceCode.chapterNumber}/file-url?path=${encodeURIComponent(lesson.source_filename)}`;
  }
  return '';
}

export default function LessonView({ lesson, onBack, onComplete, onStudyActivity, AssignedWorkView, api }) {
  if (lesson.isAssignment) return <AssignedWorkView assignment={lesson} onBack={onBack} api={api} />;
  const content = lesson.content?.trim();
  const [practiceQuestions, setPracticeQuestions] = useState(null);
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceError, setPracticeError] = useState('');
  const [materialError, setMaterialError] = useState('');
  const [docxHtml, setDocxHtml] = useState('');
  const [docxLoading, setDocxLoading] = useState(false);
  const [storySlides, setStorySlides] = useState([]);
  const [storyIndex, setStoryIndex] = useState(0);
  const [visitedStorySlides, setVisitedStorySlides] = useState(() => new Set([0]));
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyError, setStoryError] = useState('');
  const [showLessonGames, setShowLessonGames] = useState(false);
  const [readingLesson, setReadingLesson] = useState(!lesson.story_slides?.length);
  const isDocx = /\.docx$/i.test(lesson.source_filename || lesson.source_path || '');
  const materialEndpoint = getLessonMaterialEndpoint(lesson);
  const lessonGames = getLessonGames(lesson.game_slugs);
  const hasStory = lesson.story_slides?.length > 0;
  const hasReadWholeStory = storySlides.length > 0 && visitedStorySlides.size === storySlides.length;
  useLessonViewTracking(lesson.id);
  useEffect(() => {
    if (!isDocx || !materialEndpoint) {
      setDocxHtml('');
      setDocxLoading(false);
      return undefined;
    }
    let active = true;
    setDocxHtml('');
    setDocxLoading(true);
    setMaterialError('');
    (async () => {
      try {
        const result = await api(materialEndpoint);
        const response = await fetch(result.url);
        if (!response.ok) throw new Error('Không tải được tài liệu Word.');
        const html = await renderDocxHtml(await response.arrayBuffer());
        if (active) setDocxHtml(html);
      } catch (error) {
        if (active) setMaterialError(error.message || 'Không thể hiển thị tài liệu Word.');
      } finally {
        if (active) setDocxLoading(false);
      }
    })();
    return () => { active = false; };
  }, [api, isDocx, lesson.id, lesson.source_filename, lesson.source_path, materialEndpoint]);
  useEffect(() => {
    let active = true;
    setStorySlides([]);
    setStoryIndex(0);
    setVisitedStorySlides(new Set([0]));
    setReadingLesson(!lesson.story_slides?.length);
    setShowLessonGames(false);
    setStoryError('');
    if (!lesson.story_slides?.length) {
      setStoryLoading(false);
      return () => { active = false; };
    }
    setStoryLoading(true);
    api(`/api/lessons/${lesson.id}/story-images`)
      .then((data) => {
        if (active) {
          setStorySlides(data.slides || []);
          setVisitedStorySlides(new Set([0]));
        }
      })
      .catch((error) => {
        if (active) setStoryError(error.message || 'Không thể tải câu chuyện ảnh.');
      })
      .finally(() => {
        if (active) setStoryLoading(false);
      });
    return () => { active = false; };
  }, [api, lesson.id, lesson.story_slides]);
  const downloadMaterial = async () => {
    try {
      if (!materialEndpoint) throw new Error('Bài học chưa được liên kết với file trong Supabase Storage.');
      const result = await api(materialEndpoint);
      const downloadUrl = new URL(result.url);
      downloadUrl.searchParams.set('download', lesson.source_filename || '');
      const link = document.createElement('a');
      link.href = downloadUrl.toString();
      link.download = lesson.source_filename || '';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setMaterialError('');
    } catch (error) {
      setMaterialError(error.message || 'Không thể tải tài liệu.');
    }
  };
  const startPractice = async () => {
    setPracticeLoading(true);
    setPracticeError('');
    try {
      const data = await api(`/api/questions/lesson/${encodeURIComponent(lesson.id)}`);
      if (!data.questions?.length) {
        setPracticeError('Bài học này chưa có câu hỏi trong ngân hàng. Hãy nhờ giáo viên lưu câu hỏi cho bài học trước nhé.');
        return;
      }
      setPracticeQuestions(data.questions);
    } catch (error) {
      setPracticeError(error.message || 'Không thể tải câu hỏi luyện tập.');
    } finally {
      setPracticeLoading(false);
    }
  };
  const visitStorySlide = (index) => {
    setStoryIndex(index);
    setVisitedStorySlides((visited) => new Set([...visited, index]));
  };
  if (practiceQuestions) {
    return <AssignedWorkView
      assignment={{
        title: lesson.title,
        lessonTitle: lesson.title,
        lesson_id: lesson.id,
        grade: lesson.grade || 'Tiểu học',
        chapter: lesson.topic || 'Luyện tập ngân hàng câu hỏi',
        questions: practiceQuestions,
        isPractice: true
      }}
      onBack={() => setPracticeQuestions(null)}
      onStudyActivity={onStudyActivity}
      api={api}
    />;
  }
  if (showLessonGames) {
    return <LessonMiniGames
      lessonTitle={lesson.title}
      games={lessonGames}
      hasStory={hasStory}
      storyFinished={hasReadWholeStory}
      onGameFinished={(result) => recordLearningActivity({ type: 'game_play', lessonId: lesson.id, ...result })}
      onBack={() => {
        setShowLessonGames(false);
        if (!hasStory) setReadingLesson(true);
      }}
      onContinue={() => {
        setShowLessonGames(false);
        setReadingLesson(true);
      }}
    />;
  }
  return <section className={`home-panel lesson-inline ${lesson.color || 'blue'}`}>
    <div className="panel-heading">
      <div><h2>{lesson.title}</h2><p>{lesson.subject || 'Toán'} · {lesson.grade || 'Tiểu học'}</p></div>
      <button className="lesson-close" type="button" onClick={onBack}>← Quay lại</button>
    </div>
    {!readingLesson && <section className="lesson-story-view" aria-label="Câu chuyện mở đầu bài học">
      <StoryCornerArt />
      <div className="lesson-story-view-heading"><span aria-hidden="true"><SystemIcon name="lesson" className="ui-icon-xl" /></span><div><small>TRƯỚC KHI VÀO BÀI</small><h2>Cùng xem câu chuyện nhé!</h2></div></div>
      {storyLoading ? <p className="lesson-story-status">Đang tải câu chuyện...</p> : storyError ? <p className="ai-error" role="alert">{storyError}</p> : storySlides.length ? <>
        <StoryReader slides={storySlides} index={storyIndex} visited={visitedStorySlides} onSelect={visitStorySlide} />
      </> : !storyLoading && <p className="lesson-story-status">Câu chuyện chưa có ảnh để hiển thị.</p>}
      {lessonGames.length > 0 && storySlides.length > 0
        ? <button className="lesson-story-start" type="button" disabled={storyLoading} onClick={() => setShowLessonGames(true)}>
          {hasReadWholeStory ? 'Đọc xong truyện · Chơi game →' : 'Chơi game ngay →'}
        </button>
        : <button className="lesson-story-start" type="button" disabled={storyLoading} onClick={() => setReadingLesson(true)}>Bắt đầu đọc bài học →</button>}
    </section>}
    {readingLesson && lesson.story_slides?.length > 0 && <button className="lesson-story-reopen" type="button" onClick={() => setReadingLesson(false)}>← Xem lại câu chuyện ảnh</button>}
    {readingLesson && <article className={`lesson-detail ${lesson.color || 'blue'}`}>
      <LessonDetailCornerArt />
      <div className="lesson-detail-heading">
        <span className="lesson-detail-badge" aria-hidden="true">
          <LessonIllustration title={lesson.title || ''} index={0} />
        </span>
        <div><small>{lesson.subject || 'Toán'} · {lesson.grade || 'Tiểu học'}</small><h1>{lesson.title}</h1>{getLessonDescription(lesson) && <p>{getLessonDescription(lesson)}</p>}</div>
      </div>
      <div className="lesson-content">
        <LessonContentSticker />
        <LessonContentBottomArt />
        <h2 className="lesson-content-title"><LessonContentHeadingIcon /><span>Nội dung bài học</span></h2>{lesson.source_filename && <p className="lesson-material ui-inline-row"><SystemIcon name="materials" className="ui-icon-sm" /><span>Tài liệu: <b>{lesson.source_filename}</b></span>{materialEndpoint && <button className="lesson-material-open" type="button" onClick={downloadMaterial}>Tải về</button>}</p>}{docxLoading && <p className="lesson-material-status">Đang tải nội dung Word...</p>}{materialError && <p className="ai-error">{materialError}</p>}{docxHtml ? <div className="lesson-content-text lesson-docx-content" dangerouslySetInnerHTML={{ __html: docxHtml }} /> : content ? <div className="lesson-content-text">{content}</div> : <p>{docxLoading ? 'Đang đọc tài liệu bài học...' : 'Bài học này chưa có tài liệu chi tiết. Hãy xem hướng dẫn của giáo viên để bắt đầu nhé.'}</p>}</div>
      <div className="lesson-actions">
        <button className="lesson-action-button lesson-start" type="button" onClick={onComplete}><img src="/public/img/medal.png" alt="" />ĐÃ HỌC XONG BÀI NÀY ✓</button>
        <button className="lesson-action-button lesson-ai" type="button" onClick={startPractice} disabled={practiceLoading}><img src="/public/img/star.png" alt="" />{practiceLoading ? 'ĐANG TẢI CÂU HỎI...' : 'LUYỆN TẬP NGAY'}</button>
        {lessonGames.length > 0 && <button className="lesson-action-button lesson-games" type="button" onClick={() => setShowLessonGames(true)}><img src="/public/img/star.png" alt="" />CHƠI TRÒ CHƠI ({lessonGames.length})</button>}
      </div>
      {practiceError && <p className="ai-error" role="alert">{practiceError}</p>}
    </article>
    }
  </section>;
}
