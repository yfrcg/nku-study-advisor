import { readFile, readdir, writeFile } from "node:fs/promises";
const root = new URL("../data/", import.meta.url);
const coursesDir = new URL("courses/", root);
const indexesDir = new URL("indexes/", root);
const routesDir = new URL("routes/", root);

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

// Only names explicitly identified as instructors in the collected review text.
const teacherNamesByCourse = {
  AMTD0033: ["祝文壮"],
  COMP0074: ["李教授"],
  COSC0001: ["秦勇教授", "张莹教授"],
  COSC0002: ["沈玮", "李雨森"],
  COSC0003: ["任明明"],
  COSC0006: ["杨老师", "程老师"],
  COSC0007: ["辛老师", "王老师", "王伟老师"],
  COSC0009: ["gxl老师", "蒲凌君老师"],
  COSC0010: ["张建忠老师", "徐敬东老师"],
  COSC0011: [],
  COSC0012: ["蔡祥睿", "董晓东", "蔡庆琼"],
  COSC0013: ["袁晓洁老师", "宋春瑶老师", "温延龙老师"],
  COSC0014: ["任明明", "邵秀丽"],
  COSC0015: ["程明明", "刘夏雷", "郭春乐"],
  COSC0016: ["苏老师"],
  COSC0017: ["王刚老师"],
  COSC0019: ["卢冶"],
  COSC0021: ["李忠伟"],
  COSC0022: ["刘老师"],
  COSC0024: ["乜鹏"],
  COSC0025: ["王刚老师"],
  COSC0026: [],
  COSC0027: ["吴英"],
  COSC0028: ["卫老师", "刘老师"],
  COSC0029: ["程明明"],
  COSC0032: ["温延龙"],
  COSC0033: ["杨征路"],
  COSC0035: [],
  COSC0038: ["李老师"],
  COSC0043: ["张金老师", "李涛老师", "董前琨老师"],
  COSC0048: ["徐思涵"],
  COSC0054: ["侯淇彬"],
  COSC0056: ["陈老师"],
  COSC0060: ["王叙萌老师"],
  COSC0061: ["秦勇老师"],
  CPTD0007: [],
  CSSE0003: ["张玉"],
  CSSE0005: ["李老师"],
  CSSE0009: ["张玉"],
  CSSE0010: ["李涛", "谢学说"],
  CSSE0016: ["古力", "苏明", "李老师"],
  CSSE0017: [],
  CSSE0027: ["刘哲理", "张老师", "范老师", "李老师"],
  CSSE0028: ["王志"],
  CSSE0038: ["张建忠老师"],
  CSSE0042: ["苏明老师"],
  CSSE0047: ["苏明"],
  CSSE0048: ["宁博"],
  ELEC0203: ["李老师", "范老师", "黄茜老师"],
  ELEC0204: ["尚老师", "杜月老师"],
  IPTD0012: [],
  IPTD0014: ["赵佳佳", "孙海东", "李洁", "任志江"],
  IPTD0017: ["刘明明老师"],
  IPTD0018: ["练宸希老师", "赵佳佳"],
  LITE0244: ["姚孟泽老师", "李素军"],
  MITD0003: [],
  SOFT0186: [],
};

function normalizedTeacherKey(name) {
  return name.toLowerCase().replace(/[\s()[\]{}（）【】《》_-]/gu, "");
}

function normalizedCourseKey(name) {
  return name.toLowerCase().replace(/[\s()[\]{}（）【】《》_-]/gu, "");
}

function relativeCoursePath(path) {
  return path.replace(/^courses_by_id\.\{course_id\}\./u, "");
}

function repairRouteValues(value) {
  if (Array.isArray(value)) {
    return value.map(repairRouteValues);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, repairRouteValues(child)]),
    );
  }
  return typeof value === "string" ? relativeCoursePath(value) : value;
}

const courseFileNames = (await readdir(coursesDir))
  .filter((name) => name.endsWith(".json"))
  .sort();
const courses = {};

for (const fileName of courseFileNames) {
  const coursePath = new URL(fileName, coursesDir);
  const course = await readJson(coursePath);
  const names = teacherNamesByCourse[course.course_id];
  if (names !== undefined) {
    course.reviews.teacher_names = names;
    await writeJson(coursePath, course);
  }
  courses[course.course_id] = course;
}

const teacherLookupSets = new Map();
for (const [courseId, course] of Object.entries(courses)) {
  for (const teacherName of course.reviews.teacher_names ?? []) {
    const key = normalizedTeacherKey(teacherName);
    if (!teacherLookupSets.has(key)) {
      teacherLookupSets.set(key, new Set());
    }
    teacherLookupSets.get(key).add(courseId);
  }
}
const teacherLookup = Object.fromEntries(
  [...teacherLookupSets.entries()]
    .sort(([left], [right]) => left.localeCompare(right, "zh-CN"))
    .map(([key, ids]) => {
      const sortedIds = [...ids].sort();
      return [key, sortedIds.length === 1 ? sortedIds[0] : sortedIds];
    }),
);

const catalogPath = new URL("course_catalog.json", indexesDir);
const catalog = await readJson(catalogPath);
for (const [courseId, course] of Object.entries(courses)) {
  if (catalog[courseId]) {
    catalog[courseId].teacher_names = course.reviews.teacher_names ?? [];
  }
}
await writeJson(catalogPath, catalog);
await writeJson(new URL("teacher_lookup.json", indexesDir), teacherLookup);
const nameGroups = {};
for (const course of Object.values(catalog)) {
  const key = normalizedCourseKey(course.course_name);
  (nameGroups[key] ??= []).push(course.course_id);
}
const courseNameCandidates = Object.fromEntries(
  Object.entries(nameGroups)
    .filter(([, ids]) => ids.length > 1)
    .sort(([left], [right]) => left.localeCompare(right, "zh-CN"))
    .map(([key, ids]) => [key, ids.sort()]),
);
await writeJson(new URL("course_name_candidates.json", indexesDir), courseNameCandidates);

for (const routeFile of [
  "intent_routes.json",
  "resource_type_locations.json",
  "review_locations.json",
]) {
  const path = new URL(routeFile, routesDir);
  await writeJson(path, repairRouteValues(await readJson(path)));
}

const knowledgePath = new URL("course_knowledge.json", root);
const knowledge = await readJson(knowledgePath);
for (const [courseId, course] of Object.entries(courses)) {
  if (knowledge.courses_by_id[courseId]) {
    knowledge.courses_by_id[courseId].reviews.teacher_names =
      course.reviews.teacher_names ?? [];
  }
}
knowledge.indexes.teacher_lookup = teacherLookup;
knowledge.indexes.course_catalog = catalog;
knowledge.indexes.course_name_candidates = courseNameCandidates;
await writeJson(knowledgePath, knowledge);

console.log(
  `Repaired ${Object.keys(teacherNamesByCourse).length} course teacher lists, rebuilt ${Object.keys(teacherLookup).length} teacher lookup keys and ${Object.keys(courseNameCandidates).length} ambiguous-name sets, and normalized shard routes.`,
);
