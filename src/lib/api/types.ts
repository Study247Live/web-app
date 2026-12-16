export interface Page<T> {
  items: T[];
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}

export type UserRole = "ADMIN" | "TEACHER" | "STUDENT";
export type UserStatus = "ACTIVE" | "SUSPENDED";
export type CourseStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type EnrollmentStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";
export type ScheduleStatus = "SCHEDULED" | "CANCELLED" | "COMPLETED";

export interface StudentProfile {
  id: string;
  student_number: string;
}

export interface TeacherProfile {
  id: string;
  teacher_number: string;
  qualifications: string | null;
}

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  status: UserStatus;
  student_profile?: StudentProfile;
  teacher_profile?: TeacherProfile;
  created_at: string;
  updated_at: string;
}

export interface CourseTeacher {
  assignment_id: string;
  teacher_id: string;
  user_id: string;
  teacher_number: string;
  first_name: string;
  last_name: string;
  qualifications: string | null;
  assigned_at: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  status: CourseStatus;
  created_by: string;
  teachers?: CourseTeacher[];
  created_at: string;
  updated_at: string;
}

export interface TeacherAssignment {
  id: string;
  course_id: string;
  teacher_id: string;
  assigned_at: string;
}

export interface Enrollment {
  id: string;
  student_id: string;
  course_id: string;
  status: EnrollmentStatus;
  enrolled_at: string;
  updated_at: string;
}

export interface StudentEnrollment extends Enrollment {
  course_title: string;
  course_description: string;
  course_status: CourseStatus;
}

export interface CourseEnrollment extends Enrollment {
  student_number: string;
  user_id: string;
  first_name: string;
  last_name: string;
}

export interface Schedule {
  id: string;
  course_id: string;
  teacher_id: string;
  starts_at: string;
  ends_at: string;
  status: ScheduleStatus;
  created_at: string;
  updated_at: string;
}

export interface PaginationParams {
  page?: number;
  page_size?: number;
}

export interface ScheduleFilters extends PaginationParams {
  course_id?: string;
  teacher_id?: string;
  status?: ScheduleStatus;
  date_from?: string;
  date_to?: string;
}

export interface CreateScheduleRequest {
  course_id: string;
  teacher_id: string;
  starts_at: string;
  ends_at: string;
}

export interface UpdateScheduleRequest {
  teacher_id?: string;
  starts_at?: string;
  ends_at?: string;
  status?: "COMPLETED";
}
