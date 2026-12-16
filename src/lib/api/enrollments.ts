import type { ApiClient } from "@/lib/api/client";
import type {
  CourseEnrollment,
  Enrollment,
  EnrollmentStatus,
  Page,
  PaginationParams,
  StudentEnrollment,
} from "@/lib/api/types";

export interface EnrollmentFilters extends PaginationParams {
  status?: EnrollmentStatus;
}

export function enroll(
  client: ApiClient,
  courseId: string,
): Promise<Enrollment> {
  return client<Enrollment>(`/courses/${encodeURIComponent(courseId)}/enroll`, {
    method: "POST",
  });
}

export function listMine(
  client: ApiClient,
  filters: EnrollmentFilters = {},
  signal?: AbortSignal,
): Promise<Page<StudentEnrollment>> {
  return client<Page<StudentEnrollment>>("/my-courses", {
    query: filters,
    signal,
  });
}

export function listCourseEnrollments(
  client: ApiClient,
  courseId: string,
  filters: EnrollmentFilters = {},
  signal?: AbortSignal,
): Promise<Page<CourseEnrollment>> {
  return client<Page<CourseEnrollment>>(
    `/courses/${encodeURIComponent(courseId)}/enrollments`,
    { query: filters, signal },
  );
}

export function updateEnrollmentStatus(
  client: ApiClient,
  enrollmentId: string,
  status: EnrollmentStatus,
): Promise<Enrollment> {
  return client<Enrollment>(
    `/enrollments/${encodeURIComponent(enrollmentId)}`,
    { method: "PATCH", body: { status } },
  );
}
