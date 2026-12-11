const catalogModel = require('../models/catalogModel');
const adminOnly = require('../middleware/adminOnly');
const { recordAdminActionOrRespond } = require('../services/adminAudit');
const { publicErrorMessage } = require('../services/publicError');

function teacherOnly(req, res, next) {
  if (!['teacher', 'admin'].includes(req.profile?.role)) return res.status(403).json({ error: 'Chỉ giáo viên mới có quyền quản lý danh mục.' });
  return next();
}

async function listSubjects(req, res) {
  try { return res.json({ subjects: await catalogModel.list(catalogModel.getSupabaseClient(req.accessToken), 'subjects') }); }
  catch (error) { console.error(error); return res.status(500).json({ error: 'Không thể tải môn học.' }); }
}

async function listTopics(req, res) {
  try {
    const client = catalogModel.getSupabaseClient(req.accessToken);
    let query = client.from('topics').select('*').order('name');
    if (req.query.subject_id) query = query.eq('subject_id', req.query.subject_id);
    const { data, error } = await query;
    if (error) throw error;
    return res.json({ topics: data });
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Không thể tải chủ đề.' }); }
}

async function listSkills(req, res) {
  try {
    const client = catalogModel.getSupabaseClient(req.accessToken);
    let query = client.from('skills').select('*').order('name');
    if (req.query.topic_id) query = query.eq('topic_id', req.query.topic_id);
    const { data, error } = await query;
    if (error) throw error;
    return res.json({ skills: data });
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Không thể tải kỹ năng.' }); }
}

async function listClasses(req, res) {
  try {
    const client = catalogModel.getSupabaseClient(req.accessToken);
    const classes = req.profile.role === 'admin'
      ? await catalogModel.listManagedClasses(client)
      : await catalogModel.listClasses(client, req.user.id);
    return res.json({ classes });
  }
  catch (error) { console.error(error); return res.status(500).json({ error: 'Không thể tải lớp học.' }); }
}

async function listClassStudents(req, res) {
  if (!['teacher', 'admin'].includes(req.profile?.role)) {
    return res.status(403).json({ error: 'Chỉ giáo viên mới có quyền xem danh sách học sinh.' });
  }
  try {
    const students = await catalogModel.listClassStudents(catalogModel.getSupabaseClient(req.accessToken), req.params.id);
    return res.json({ students });
  } catch (error) {
    console.error('Could not load class students:', error);
    return res.status(500).json({ error: 'Không thể tải danh sách học sinh.' });
  }
}

async function listManagerClassStudents(req, res) {
  try {
    const students = await catalogModel.managerListClassStudents(
      catalogModel.getSupabaseClient(req.accessToken),
      req.params.id
    );
    return res.json({ students });
  } catch (error) {
    console.error('Could not load manager class students:', error);
    return res.status(500).json({ error: 'Không thể tải danh sách học sinh trong lớp.' });
  }
}

async function removeManagerClassMember(req, res) {
  try {
    const member = await catalogModel.managerRemoveClassMember(
      catalogModel.getSupabaseClient(req.accessToken),
      req.params.classId,
      req.params.studentId
    );
    if (!await recordAdminActionOrRespond(req, res, {
      action: 'class.student_removed',
      target_type: 'class',
      target_id: req.params.classId,
      details: { student_id: req.params.studentId }
    })) return;
    return res.json({ member });
  } catch (error) {
    console.error('Could not remove student from class:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể xóa học sinh khỏi lớp.') });
  }
}

function validateSubjectInput(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (!name || name.length > 120 || description.length > 1000) {
    res.status(400).json({ error: 'Tên môn học (tối đa 120 ký tự) và mô tả (tối đa 1000 ký tự) không hợp lệ.' });
    return null;
  }
  return { name, description };
}

async function createManagedSubject(req, res) {
  const input = validateSubjectInput(req, res);
  if (!input) return;
  try {
    const subject = await catalogModel.createSubject(catalogModel.getSupabaseClient(req.accessToken), {
      ...input,
      created_by: req.user.id
    });
    if (!await recordAdminActionOrRespond(req, res, {
      action: 'subject.created',
      target_type: 'subject',
      target_id: subject.id,
      details: { name: subject.name }
    })) return;
    return res.status(201).json({ subject });
  } catch (error) {
    console.error('Could not create managed subject:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể tạo môn học.') });
  }
}

async function updateManagedSubject(req, res) {
  const input = validateSubjectInput(req, res);
  if (!input) return;
  try {
    const subject = await catalogModel.updateSubject(
      catalogModel.getSupabaseClient(req.accessToken),
      req.params.id,
      input.name,
      input.description
    );
    if (!await recordAdminActionOrRespond(req, res, {
      action: 'subject.updated',
      target_type: 'subject',
      target_id: subject.id,
      details: { name: subject.name }
    })) return;
    return res.json({ subject });
  } catch (error) {
    console.error('Could not update managed subject:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể cập nhật môn học.') });
  }
}

async function removeManagedSubject(req, res) {
  try {
    const subject = await catalogModel.removeSubject(catalogModel.getSupabaseClient(req.accessToken), req.params.id);
    if (!await recordAdminActionOrRespond(req, res, {
      action: 'subject.deleted',
      target_type: 'subject',
      target_id: subject.id,
      details: { name: subject.name }
    })) return;
    return res.json({ subject });
  } catch (error) {
    console.error('Could not remove managed subject:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể xóa môn học.') });
  }
}

async function createSubject(req, res) {
  try {
    const subject = await catalogModel.createSubject(catalogModel.getSupabaseClient(req.accessToken), {
      name: req.body?.name?.trim(),
      description: req.body?.description?.trim() || '',
      created_by: req.user.id
    });
    if (req.profile.role === 'admin' && !await recordAdminActionOrRespond(req, res, {
      action: 'subject.created',
      target_type: 'subject',
      target_id: subject.id,
      details: { name: subject.name }
    })) return;
    return res.status(201).json({ subject });
  } catch (error) {
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể tạo môn học.') });
  }
}

async function createTopic(req, res) {
  try {
    const topic = await catalogModel.create(catalogModel.getSupabaseClient(req.accessToken), 'topics', {
      subject_id: req.body?.subject_id,
      name: req.body?.name?.trim(),
      description: req.body?.description?.trim() || ''
    });
    if (req.profile.role === 'admin' && !await recordAdminActionOrRespond(req, res, {
      action: 'topic.created',
      target_type: 'topic',
      target_id: topic.id,
      details: { name: topic.name, subject_id: topic.subject_id }
    })) return;
    return res.status(201).json({ topic });
  } catch (error) {
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể tạo chủ đề.') });
  }
}

async function createSkill(req, res) {
  try {
    const skill = await catalogModel.create(catalogModel.getSupabaseClient(req.accessToken), 'skills', {
      topic_id: req.body?.topic_id,
      name: req.body?.name?.trim(),
      description: req.body?.description?.trim() || ''
    });
    if (req.profile.role === 'admin' && !await recordAdminActionOrRespond(req, res, {
      action: 'skill.created',
      target_type: 'skill',
      target_id: skill.id,
      details: { name: skill.name, topic_id: skill.topic_id }
    })) return;
    return res.status(201).json({ skill });
  } catch (error) {
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể tạo kỹ năng.') });
  }
}

async function createClass(req, res) {
  try {
    const client = catalogModel.getSupabaseClient(req.accessToken);
    const item = req.profile.role === 'admin'
      ? await catalogModel.managerCreateClass(client, req.body?.name?.trim(), req.body?.grade?.trim(), req.body?.teacher_id || null)
      : await catalogModel.create(client, 'classes', { name: req.body?.name?.trim(), grade: req.body?.grade?.trim(), created_by: req.user.id });
    if (req.profile.role === 'admin' && !await recordAdminActionOrRespond(req, res, {
      action: 'class.created',
      target_type: 'class',
      target_id: item.id,
      details: { name: item.name, grade: item.grade, teacher_id: req.body?.teacher_id || null }
    })) return;
    return res.status(201).json({ class: item });
  }
  catch (error) { return res.status(400).json({ error: publicErrorMessage(error, 'Không thể tạo lớp học.') }); }
}

async function addClassMember(req, res) {
  const classId = typeof req.body?.class_id === 'string' ? req.body.class_id : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!classId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Vui lòng chọn lớp và nhập email học sinh hợp lệ.' });
  }
  try {
    const member = req.profile.role === 'admin'
      ? await catalogModel.managerAddClassMember(catalogModel.getSupabaseClient(req.accessToken), classId, email)
      : await catalogModel.addClassMember(catalogModel.getSupabaseClient(req.accessToken), classId, email);
    if (req.profile.role === 'admin' && !await recordAdminActionOrRespond(req, res, {
      action: 'class.student_added',
      target_type: 'class',
      target_id: classId,
      details: { student_id: member.student_id || member.id || null, email }
    })) return;
    return res.status(201).json({ member });
  } catch (error) {
    console.error('Could not add student to class:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể thêm học sinh vào lớp.') });
  }
}

async function updateClass(req, res) {
  const classId = typeof req.params.id === 'string' ? req.params.id : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const grade = typeof req.body?.grade === 'string' ? req.body.grade.trim() : '';
  const teacherId = req.body?.teacher_id || null;
  if (!classId || !name || !grade) return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên lớp và khối.' });
  try {
    const item = await catalogModel.managerUpdateClass(catalogModel.getSupabaseClient(req.accessToken), classId, name, grade, teacherId);
    if (!await recordAdminActionOrRespond(req, res, {
      action: 'class.updated',
      target_type: 'class',
      target_id: item.id || classId,
      details: { name, grade, teacher_id: teacherId }
    })) return;
    return res.json({ class: item });
  } catch (error) {
    console.error('Could not update class:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể cập nhật lớp học.') });
  }
}

async function listManagementOptions(req, res) {
  try {
    const client = catalogModel.getSupabaseClient(req.accessToken);
    return res.json({
      teachers: await catalogModel.listTeachers(client),
      classes: await catalogModel.listManagedClasses(client)
    });
  } catch (error) {
    console.error('Could not load management options:', error);
    return res.status(500).json({ error: 'Không thể tải dữ liệu quản lý lớp.' });
  }
}

module.exports = { teacherOnly, adminOnly, listSubjects, listTopics, listSkills, listClasses, listClassStudents, listManagerClassStudents, removeManagerClassMember, listManagementOptions, createSubject, createTopic, createSkill, createClass, updateClass, addClassMember, createManagedSubject, updateManagedSubject, removeManagedSubject };
