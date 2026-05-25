---
name: nku-study-advisor
description: Unified course lookup skill for manually curated study materials and course reviews. Use when answering what resources a course has, whether it includes exam papers, notes, lab or assignment materials, and what students say about teachers, workload, grading, or overall course experience. This skill must first resolve the course and intent through the small shard index files under data/indexes and data/routes, then read only the matched per-course JSON file under data/courses.
---

# nku-study-advisor

Use the sharded files under `data/` as the source of truth.

Do not start by reading `data/course_knowledge.json`. That file is only the build artifact and validation baseline.

## Workflow

Always follow this order:

1. Read `data/indexes/course_lookup.json` and resolve the course to a `course_id`.
2. If a bare course name does not resolve, read `data/indexes/course_name_candidates.json`; an entry there means multiple recorded course codes share that exact normalized name.
3. Read `data/routes/intent_routes.json` and resolve the question type.
4. Read `data/routes/resource_type_locations.json` and `data/routes/review_locations.json` only if needed for label/path hints.
5. Read `data/courses/{course_id}.json` for the resolved ID, or each listed candidate file for an ambiguous bare name.
6. Answer from the matched resources and review sections only. Do not infer content that is not present in the JSON.

## Built-in Index

Read these files first instead of scanning any large JSON file:

- Course lookup: `data/indexes/course_lookup.json`
- Ambiguous exact-name candidates: `data/indexes/course_name_candidates.json`
- Course catalog: `data/indexes/course_catalog.json`
- Teacher lookup: `data/indexes/teacher_lookup.json`
- Intent routing: `data/routes/intent_routes.json`
- Resource type location map: `data/routes/resource_type_locations.json`
- Review location map: `data/routes/review_locations.json`
- Per-course payload: `data/courses/{course_id}.json`

Use this routing table:

- 课程全览 / 这门课怎么样 / 有哪些资料: `course_overview`
  Read `resource_groups` and `reviews`.
- 课程评价 / 上课体验 / 给分 / 难度: `course_reviews`
  Read `reviews`.
- 老师 / 授课风格 / 教师反馈: `teacher_feedback`
  Read `reviews`.
- 考前刷题 / 试卷 / 真题: `exam_practice`
  Read `exam_paper` and `exam_with_answers`. If both are empty, read `folder_collection` and `external_reference` as supplementary material.
- 有没有答案 / 带答案试卷: `answer_key`
  Read `exam_with_answers`.
- 有没有笔记 / 讲义: `notes`
  Read `note`.
- 有没有大纲: `syllabus`
  Read `syllabus`.
- 作业 / 实验 / 课程设计 / 大作业: `assignment_materials`
  Read `folder_collection` and `other`. If both are empty, read `note`.
- 补充资料 / 网盘 / 外部参考: `supplementary`
  Read `folder_collection`, `external_reference`, and `other`.

## Answering Rules

1. Normalize the course name mentally the same way the JSON does: ignore spaces and common brackets if needed, then match through `indexes.course_lookup`.
2. After a course is resolved, do not scan other course files. For an exact-name ambiguity listed in `course_name_candidates`, read only those candidate files and keep their results separated by `course_id`.
3. For resource questions, prefer listing each matched resource with:
   - `title`
   - resource type label
   - `source_url`
   - `summary`
   - `origin`
4. For review questions, prefer summarizing from `reviews.review_sections`, `reviews.teacher_names`, and `reviews.reviewer_names`.
5. When the question is about existence only, answer directly with yes/no first, then list the matched items if they exist.
6. If the course is missing, or the routed section is empty, say the current data has not collected the relevant materials.
7. If the normalized course name is listed in `data/indexes/course_name_candidates.json`, explain that multiple course codes exist and show relevant matched results separately by code instead of merging them.
8. If no lookup or candidate entry exists, use `data/indexes/course_catalog.json` to suggest concrete possible courses instead of guessing.

## Output Style

Keep answers concise. When multiple resource types are involved, group by type. Reuse the stored `summary` as the default explanation of what each item is useful for. For course-overview questions, answer in this order: review snapshot first, resource groups second.
