# Attendance Management App – Backend

## Stack
Node, TypeScript (strict, NodeNext, `noUncheckedIndexedAccess`), Express 4, Mongoose 8 / MongoDB, pnpm. JWT auth via cookie. Dates: `dayjs`, `date-fns`.

## Commands
- `pnpm build` – `tsc` (output in `dist/`)
- `pnpm dev` – tsc watch + node watch on `dist/src/index.js`
- `pnpm start` – run built app
- No test framework exists; verify with `pnpm build` and manual API calls.

## Layout (`src/`)
- `index.ts` (dotenv, DB connect, listen), `app.ts` (mounts each router directly, e.g. `app.use("/api/v1/dashboard", dashboardRouter)`, then `notFound` and `errorHandler`). There is no route index file.
- `routes/*.route.ts`, `controllers/` (plus `students/`, `reports/`), `models/*.model.ts`, `middlewares/`, `utils/`, `@types/`, `templates/*.hbs`.
- `globals.d.ts` types `req.user` as `any` and declares env vars.

## Auth
`protect` (`middlewares/auth.middleware.ts`) verifies the `jwt` cookie and sets `req.user`. `admin` requires `req.user.role === "admin"` and must follow `protect`. Roles are `teacher` and `admin` only (both are `User` documents). Controllers branch on role inline.

## Conventions
- Wrap handlers in `asyncHandler(async (req, res): Promise<any> => {...})`.
- Respond with `res.json(new APIResponse(200, data, "Success"))`.
- Errors: `res.status(400); throw new Error("msg")`. `errorHandler` formats them.
- Pagination is manual (`page`, `recordsPerPage`, `countDocuments`, `skip/limit`).
- Date ranges use `setHours(0,0,0,0)` / `(23,59,59,999)` bounds.
- Imports are inconsistent about `.js` suffixes; both work.

## Data model
- **Student**: `studentId`, `group` -> Group, `courseName` -> Course, `currentYear`, `currentSemester`, `status` (indexed; `STUDENT_STATUSES` = active, inactive, graduated, dropped, suspended, withdrawn), `statusHistory[]`.
- **Course**: effectively a batch/intake. `name`, `intake`, `type` (BSc|HND|NCC), `semesters[]` with `startDate`, `endDate`, `modules[]`, `breaks[]`.
- **Group**: `name`, `course`, `timeTable`, `isActive`, `isArchived`, merge fields.
- **TimeTable**: one doc per group. `entries[]` = `{dayOfWeek, subject, teacher, startTime, endTime, room}` with `"HH:mm"` string times.
- **Attendance**: one doc per marked session. `date`, `group`, `subject`, `teacher`, `startTime`, `endTime`, `records[]` = `{studentId, status: present|absent|leave, reason, interventions}`.
- **User**: teacher or admin, `subjects[]`, `isActive`.
- **Subject**: `name`, `code`.
- Mongo collection names for `$lookup`: `groups`, `subjects`, `users`, `students`, `courses`, `attendances`, `timetables`.

## Known gotchas
- `updateStudentsStatus` (`controllers/student.controller.ts`) writes `statusUpdatedAt`, but the schema field is `statusUpdatedOn`, so the write is dropped.
- `room` is required in the TimeTable schema but missing from the `TimeTableEntries` interface.
- Inside aggregates, `req.user._id` is already an ObjectId; cast string ids with `new mongoose.Types.ObjectId(str)`.
