import { readFile, readdir } from "node:fs/promises";

const root = new URL("../data/", import.meta.url);
const coursesDir = new URL("courses/", root);
const indexesDir = new URL("indexes/", root);
const routesDir = new URL("routes/", root);
const failures = [];

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    failures.push(`${path.pathname}: invalid JSON (${error.message})`);
    return null;
  }
}

function check(condition, message) {
  if (!condition) {
    failures.push(message);
  }
}

function normalizedTeacherKey(name) {
  return name.toLowerCase().replace(/[\s()[\]{}（）【】《》_-]/gu, "");
}

function normalizedCourseKey(name) {
  return name.toLowerCase().replace(/[\s()[\]{}（）【】《》_-]/gu, "");
}

function collectStrings(value) {
  if (Array.isArray(value)) {
    return value.flatMap(collectStrings);
  }
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(collectStrings);
  }
  return typeof value === "string" ? [value] : [];
}

const jsonFiles = [];
async function findJsonFiles(url) {
  for (const entry of await readdir(url, { withFileTypes: true })) {
    const child = new URL(entry.name + (entry.isDirectory() ? "/" : ""), url);
    if (entry.isDirectory()) {
      await findJsonFiles(child);
    } else if (entry.name.endsWith(".json")) {
      jsonFiles.push(child);
    }
  }
}
await findJsonFiles(root);
await Promise.all(jsonFiles.map(readJson));

const courseFiles = (await readdir(coursesDir))
  .filter((name) => name.endsWith(".json"))
  .sort();
const courses = {};
for (const fileName of courseFiles) {
  const course = await readJson(new URL(fileName, coursesDir));
  if (!course) continue;
  const courseId = fileName.slice(0, -5);
  courses[courseId] = course;
  check(course.course_id === courseId, `${fileName}: course_id does not match file name`);
  check(course.resource_groups && course.reviews, `${fileName}: missing payload sections`);
  for (const [group, items] of Object.entries(course.resource_groups ?? {})) {
    check(
      Array.isArray(items) && course.resource_counts[group] === items.length,
      `${fileName}: count mismatch for resource_groups.${group}`,
    );
    for (const item of items) {
      check(Boolean(item.source_url && item.origin), `${fileName}: resource lacks source metadata`);
    }
  }
}

const lookup = await readJson(new URL("course_lookup.json", indexesDir));
const catalog = await readJson(new URL("course_catalog.json", indexesDir));
const teacherLookup = await readJson(new URL("teacher_lookup.json", indexesDir));
const courseOrder = await readJson(new URL("course_order.json", indexesDir));
const resourceTypeToCourses = await readJson(
  new URL("resource_type_to_courses.json", indexesDir),
);
const courseNameCandidates = await readJson(
  new URL("course_name_candidates.json", indexesDir),
);
const referenced = new Set(Object.values(lookup ?? {}));
check(
  referenced.size === courseFiles.length,
  `course_lookup refers to ${referenced.size} courses; found ${courseFiles.length} course files`,
);
for (const courseId of referenced) {
  check(Boolean(courses[courseId]), `course_lookup references missing course ${courseId}`);
}
for (const [courseId, course] of Object.entries(courses)) {
  check(Boolean(catalog?.[courseId]), `course_catalog is missing ${courseId}`);
  check(
    JSON.stringify(catalog?.[courseId]?.teacher_names ?? []) ===
      JSON.stringify(course.reviews.teacher_names ?? []),
    `course_catalog teacher_names differs for ${courseId}`,
  );
}
const rebuiltResourceTypes = Object.fromEntries(
  Object.keys(courses[courseOrder[0]].resource_groups).map((group) => [
    group,
    courseOrder.filter((courseId) => courses[courseId].resource_counts[group] > 0),
  ]),
);
check(
  JSON.stringify(resourceTypeToCourses) === JSON.stringify(rebuiltResourceTypes),
  "resource_type_to_courses differs from course payloads",
);
const groupedCourseNames = {};
for (const course of Object.values(catalog)) {
  const key = normalizedCourseKey(course.course_name);
  (groupedCourseNames[key] ??= []).push(course.course_id);
}
const rebuiltCandidates = Object.fromEntries(
  Object.entries(groupedCourseNames)
    .filter(([, ids]) => ids.length > 1)
    .sort(([left], [right]) => left.localeCompare(right, "zh-CN"))
    .map(([key, ids]) => [key, ids.sort()]),
);
check(
  JSON.stringify(courseNameCandidates) === JSON.stringify(rebuiltCandidates),
  "course_name_candidates differs from duplicate catalog names",
);

const rebuiltTeachers = {};
for (const [courseId, course] of Object.entries(courses)) {
  for (const name of course.reviews.teacher_names ?? []) {
    const key = normalizedTeacherKey(name);
    (rebuiltTeachers[key] ??= []).push(courseId);
  }
}
for (const [key, ids] of Object.entries(rebuiltTeachers)) {
  const expected = [...new Set(ids)].sort();
  const actual = Array.isArray(teacherLookup?.[key])
    ? [...teacherLookup[key]].sort()
    : teacherLookup?.[key]
      ? [teacherLookup[key]]
      : [];
  check(
    JSON.stringify(actual) === JSON.stringify(expected),
    `teacher_lookup differs for ${key}`,
  );
}
check(
  Object.keys(teacherLookup ?? {}).length === Object.keys(rebuiltTeachers).length,
  "teacher_lookup contains keys not represented in course payloads",
);
for (const invalid of [
  "magiclink",
  "考核方式",
  "往年题库",
  "综合学生评论",
  "其他学生评论",
  "x替换为你抽取的老师",
  "lab1",
  "lab2",
  "lab3",
  "期末大作业占50%",
]) {
  check(!teacherLookup?.[invalid], `teacher_lookup retains polluted key ${invalid}`);
}

for (const fileName of [
  "intent_routes.json",
  "resource_type_locations.json",
  "review_locations.json",
]) {
  const routeData = await readJson(new URL(fileName, routesDir));
  const stale = collectStrings(routeData).filter((value) =>
    value.startsWith("courses_by_id.{course_id}."),
  );
  check(stale.length === 0, `${fileName}: retains aggregate-only path templates`);
}

const knowledge = await readJson(new URL("course_knowledge.json", root));
check(
  JSON.stringify(knowledge?.indexes?.teacher_lookup) === JSON.stringify(teacherLookup),
  "course_knowledge teacher_lookup differs from shard index",
);
check(
  JSON.stringify(knowledge?.indexes?.course_catalog) === JSON.stringify(catalog),
  "course_knowledge course_catalog differs from shard index",
);
check(
  JSON.stringify(knowledge?.indexes?.resource_type_to_courses) ===
    JSON.stringify(resourceTypeToCourses),
  "course_knowledge resource type index differs from shard index",
);
check(
  JSON.stringify(knowledge?.indexes?.course_name_candidates) ===
    JSON.stringify(courseNameCandidates),
  "course_knowledge ambiguous-name index differs from shard index",
);
for (const [courseId, course] of Object.entries(courses)) {
  check(
    JSON.stringify(knowledge?.courses_by_id?.[courseId]) === JSON.stringify(course),
    `course_knowledge payload differs from shard for ${courseId}`,
  );
}
const importedRaw = await readJson(
  new URL("sources/nku_sms_exams.json", root),
);
const importedPayloadCount = Object.values(courses).reduce(
  (count, course) =>
    count +
    Object.values(course.resource_groups).reduce(
      (nested, items) => nested + items.filter((item) => item.origin === "nku_sms_exams").length,
      0,
    ),
  0,
);
check(
  importedPayloadCount === importedRaw?.length,
  `nku_sms_exams source/payload count mismatch (${importedRaw?.length} raw vs ${importedPayloadCount} loaded)`,
);

if (failures.length > 0) {
  console.error(`Validation failed with ${failures.length} issue(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `Validated ${jsonFiles.length} JSON files, ${courseFiles.length} courses, routes, counts, and teacher indexes.`,
  );
}
