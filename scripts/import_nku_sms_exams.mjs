import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const origin = "nku_sms_exams";
const repository = "zawnpn/nku-sms-exams";
const branch = "main";
const root = new URL("../data/", import.meta.url);
const coursesDir = new URL("courses/", root);
const indexesDir = new URL("indexes/", root);
const sourcesDir = new URL("sources/", root);
const rawOutput = new URL("nku_sms_exams.json", sourcesDir);

const exactCourseMatchers = [
  { courseId: "COSC0007", courseName: "数据结构", needle: "数据结构" },
  { courseId: "CSSE0048", courseName: "信息论", needle: "信息论" },
  { courseId: "CSSE0050", courseName: "代数与编码", needle: "代数与编码" },
];

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function fileUrl(path) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `https://github.com/${repository}/blob/${branch}/${encodedPath}`;
}

function resourceType(path) {
  return /(答案|解答)/u.test(path) ? "exam_with_answers" : "exam_paper";
}

const response = await fetch(
  `https://api.github.com/repos/${repository}/git/trees/${branch}?recursive=1`,
  { headers: { Accept: "application/vnd.github+json", "User-Agent": "nku-study-advisor" } },
);
if (!response.ok) {
  throw new Error(`GitHub tree request failed: ${response.status} ${response.statusText}`);
}
const tree = await response.json();
if (tree.truncated) {
  throw new Error("GitHub returned a truncated repository tree; refusing incomplete import.");
}

const rawResources = [];
for (const match of exactCourseMatchers) {
  const matchedPaths = tree.tree
    .filter(
      (entry) =>
        entry.type === "blob" &&
        /\.(pdf|docx?|jpg|png)$/iu.test(entry.path) &&
        entry.path.includes(match.needle),
    )
    .map((entry) => entry.path)
    .sort((left, right) => left.localeCompare(right, "zh-CN"));
  for (const path of matchedPaths) {
    const type = resourceType(path);
    rawResources.push({
      course_id: match.courseId,
      course_name: match.courseName,
      title: path.split("/").at(-1),
      source_url: fileUrl(path),
      resource_type: type,
      summary:
        type === "exam_with_answers"
          ? "NKU SMS Exams 收录的带解答试卷资料，适合做题后核对。"
          : "NKU SMS Exams 收录的历年试卷或回忆卷，适合考前练习。",
    });
  }
}
await mkdir(sourcesDir, { recursive: true });
await writeJson(rawOutput, rawResources);

const courseFileNames = (await readdir(coursesDir))
  .filter((name) => name.endsWith(".json"))
  .sort();
const courses = {};
for (const fileName of courseFileNames) {
  const coursePath = new URL(fileName, coursesDir);
  const course = await readJson(coursePath);
  for (const group of Object.keys(course.resource_groups)) {
    course.resource_groups[group] = course.resource_groups[group].filter(
      (item) => item.origin !== origin,
    );
  }
  courses[course.course_id] = { course, coursePath };
}

for (const resource of rawResources) {
  const target = courses[resource.course_id]?.course;
  if (!target) {
    throw new Error(`Matched source resource has no local course: ${resource.course_id}`);
  }
  const { resource_type: group, course_id: _id, course_name: _name, ...item } = resource;
  target.resource_groups[group].push({ ...item, origin });
}

for (const { course, coursePath } of Object.values(courses)) {
  course.resource_counts = Object.fromEntries(
    Object.entries(course.resource_groups).map(([group, items]) => [group, items.length]),
  );
  await writeJson(coursePath, course);
}

const catalogPath = new URL("course_catalog.json", indexesDir);
const catalog = await readJson(catalogPath);
for (const [courseId, { course }] of Object.entries(courses)) {
  catalog[courseId].resource_counts = course.resource_counts;
}
await writeJson(catalogPath, catalog);

const courseOrder = await readJson(new URL("course_order.json", indexesDir));
const groups = Object.keys(courses[courseOrder[0]].course.resource_groups);
const resourceTypeToCourses = Object.fromEntries(
  groups.map((group) => [
    group,
    courseOrder.filter((courseId) => courses[courseId].course.resource_counts[group] > 0),
  ]),
);
await writeJson(new URL("resource_type_to_courses.json", indexesDir), resourceTypeToCourses);

const knowledgePath = new URL("course_knowledge.json", root);
const knowledge = await readJson(knowledgePath);
for (const [courseId, { course }] of Object.entries(courses)) {
  knowledge.courses_by_id[courseId].resource_groups = course.resource_groups;
  knowledge.courses_by_id[courseId].resource_counts = course.resource_counts;
}
knowledge.indexes.course_catalog = catalog;
knowledge.indexes.resource_type_to_courses = resourceTypeToCourses;
await writeJson(knowledgePath, knowledge);

console.log(
  `Imported ${rawResources.length} ${origin} resources for ${exactCourseMatchers.length} exact-match courses.`,
);
