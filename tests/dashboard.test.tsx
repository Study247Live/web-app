import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/(protected)/dashboard/page";

const useApplicationUser = vi.fn();

vi.mock("@/providers/application-provider", () => ({
  useApplicationUser: () => useApplicationUser(),
}));

describe("dashboard profile", () => {
  beforeEach(() => {
    useApplicationUser.mockReturnValue({
      user: {
        id: "user-1",
        email: "jane@example.com",
        first_name: "Jane",
        last_name: "Doe",
        status: "ACTIVE",
        student_profile: {
          id: "student-1",
          student_number: "S-10001",
        },
        teacher_profile: {
          id: "teacher-1",
          teacher_number: "T-10001",
          qualifications: "MSc Mathematics",
        },
        created_at: "2026-12-17T08:30:00Z",
        updated_at: "2026-12-17T08:30:00Z",
      },
    });
  });

  it("shows the application profile returned by users/me", () => {
    render(<DashboardPage />);

    expect(screen.getByText("Welcome, Jane Doe")).toBeInTheDocument();
    expect(screen.getByText("jane@example.com")).toBeInTheDocument();
    expect(screen.getByText("S-10001")).toBeInTheDocument();
    expect(screen.getByText("T-10001")).toBeInTheDocument();
    expect(screen.getByText("MSc Mathematics")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("omits role-specific sections when the API omits those profiles", () => {
    useApplicationUser.mockReturnValue({
      user: {
        id: "user-2",
        email: "user@example.com",
        first_name: "Regular",
        last_name: "User",
        status: "ACTIVE",
        created_at: "2026-12-17T08:30:00Z",
        updated_at: "2026-12-17T08:30:00Z",
      },
    });

    render(<DashboardPage />);

    expect(screen.queryByText("Learning profiles")).not.toBeInTheDocument();
    expect(screen.queryByText("Student profile")).not.toBeInTheDocument();
    expect(screen.queryByText("Teacher profile")).not.toBeInTheDocument();
  });
});
