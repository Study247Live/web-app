import type { ApiClient } from "@/lib/api/client";
import type {
  Course,
  CourseStatus,
  Page,
  PaginationParams,
  TeacherAssignment,
} from "@/lib/api/types";

export interface CourseFilters extends PaginationParams {
  status?: CourseStatus;
}

export function listCourses(
  client: ApiClient,
  filters: CourseFilters = {},
  signal?: AbortSignal,
): Promise<Page<Course>> {
  return client<Page<Course>>("/courses", { query: filters, signal });
}

export function getCourse(
  client: ApiClient,
  courseId: string,
  signal?: AbortSignal,
): Promise<Course> {
  return client<Course>(`/courses/${encodeURIComponent(courseId)}`, { signal });
}

export function createCourse(
  client: ApiClient,
  body: { title: string; description?: string },
): Promise<Course> {
  return client<Course>("/courses", { method: "POST", body });
}

export function updateCourse(
  client: ApiClient,
  courseId: string,
  body: { title?: string; description?: string; status?: CourseStatus },
): Promise<Course> {
  return client<Course>(`/courses/${encodeURIComponent(courseId)}`, {
    method: "PATCH",
    body,
  });
}

export function assignTeacher(
  client: ApiClient,
  courseId: string,
  teacherId: string,
): Promise<TeacherAssignment> {
  return client<TeacherAssignment>(
    `/courses/${encodeURIComponent(courseId)}/teachers`,
    { method: "POST", body: { teacher_id: teacherId } },
  );
}

export function removeTeacher(
  client: ApiClient,
  courseId: string,
  teacherId: string,
): Promise<void> {
  return client<void>(
    `/courses/${encodeURIComponent(courseId)}/teachers/${encodeURIComponent(teacherId)}`,
    { method: "DELETE" },
  );
}
