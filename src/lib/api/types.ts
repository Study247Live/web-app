export type UserStatus = "ACTIVE" | "SUSPENDED";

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
  followers_count: number;
  following_count: number;
  created_at: string;
  updated_at: string;
}

export interface FollowStatus {
  is_following: boolean;
  is_followed_by: boolean;
  is_mutual: boolean;
}

export interface PublicUserProfile {
  id: string;
  first_name: string;
  last_name: string;
  display_name: string;
  followers_count: number;
  following_count: number;
  is_following: boolean | null;
  is_followed_by: boolean | null;
}

export interface FollowUser {
  id: string;
  first_name: string;
  last_name: string;
  display_name: string;
  is_following: boolean;
}

export interface FollowUserPage {
  items: FollowUser[];
  next_cursor?: string;
  has_more: boolean;
}
