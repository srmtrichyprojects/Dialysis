using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace TsrmDialysisApi.Models;

[Table("patients")]
public class PatientEntity
{
    [Key]
    [MaxLength(64)]
    public string Id { get; set; } = string.Empty;

    [MaxLength(64)]
    public string? Uhid { get; set; }

    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    public int Age { get; set; }

    [MaxLength(32)]
    public string Sex { get; set; } = string.Empty;

    [MaxLength(32)]
    public string Blood { get; set; } = string.Empty;

    [MaxLength(64)]
    public string Phone { get; set; } = string.Empty;

    [MaxLength(300)]
    public string Diagnosis { get; set; } = string.Empty;

    [MaxLength(64)]
    public string Status { get; set; } = "New Consultation";

    [MaxLength(64)]
    public string Pool { get; set; } = string.Empty;

    public int? AssignedMachineId { get; set; }

    [MaxLength(16)]
    public string? AssignedShift { get; set; }

    [MaxLength(128)]
    public string? SessionId { get; set; }

    [MaxLength(160)]
    public string? Doctor { get; set; }

    [Column(TypeName = "jsonb")]
    public string PayloadJson { get; set; } = "{}";

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

[Table("machines")]
public class MachineEntity
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    [MaxLength(64)]
    public string Pool { get; set; } = string.Empty;

    [MaxLength(32)]
    public string Bay { get; set; } = string.Empty;

    [MaxLength(48)]
    public string Status { get; set; } = "READY";

    [MaxLength(64)]
    public string? Asset { get; set; }

    [MaxLength(64)]
    public string? Serial { get; set; }

    [MaxLength(128)]
    public string? Model { get; set; }

    [MaxLength(128)]
    public string? Technician { get; set; }

    [MaxLength(128)]
    public string? Nurse { get; set; }

    [MaxLength(128)]
    public string? PgDoctor { get; set; }

    [MaxLength(128)]
    public string? JrDoctor { get; set; }

    public bool AdminLocked { get; set; }

    [MaxLength(500)]
    public string? LockReason { get; set; }

    public bool CleaningRequired { get; set; }

    [MaxLength(32)]
    public string? MaintenanceLastDate { get; set; }

    [MaxLength(64)]
    public string? MaintenanceCycle { get; set; }

    [MaxLength(32)]
    public string? MaintenanceNextDueDate { get; set; }

    [MaxLength(160)]
    public string? MaintenanceApprovedBy { get; set; }

    [MaxLength(64)]
    public string? MaintenanceApprovedAt { get; set; }

    [MaxLength(500)]
    public string? MaintenanceNotes { get; set; }

    public bool WcLocked { get; set; }

    [MaxLength(48)]
    public string? PreWcStatus { get; set; }

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

[Table("bookings")]
public class BookingEntity
{
    [Key]
    [MaxLength(128)]
    public string Id { get; set; } = string.Empty;

    [MaxLength(32)]
    public string Date { get; set; } = string.Empty;

    [MaxLength(32)]
    public string Shift { get; set; } = string.Empty;

    public int Machine { get; set; }

    [MaxLength(200)]
    public string Patient { get; set; } = string.Empty;

    [MaxLength(48)]
    public string? Status { get; set; }

    [MaxLength(128)]
    public string? Dialyzer { get; set; }

    public int? Duration { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[Table("cleaning_evidences")]
public class EvidenceEntity
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int MachineId { get; set; }

    [Column(TypeName = "jsonb")]
    public string PayloadJson { get; set; } = "{}";

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

[Table("audit_logs")]
public class AuditLogEntity
{
    [Key]
    public long Id { get; set; }

    [MaxLength(32)]
    public string Time { get; set; } = string.Empty;

    [MaxLength(64)]
    public string User { get; set; } = string.Empty;

    [MaxLength(200)]
    public string Action { get; set; } = string.Empty;

    [MaxLength(600)]
    public string Detail { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[Table("portal_users")]
public class PortalUserEntity
{
    [Key]
    [MaxLength(64)]
    public string Id { get; set; } = string.Empty;

    [MaxLength(160)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(200)]
    public string Email { get; set; } = string.Empty;

    [MaxLength(48)]
    public string Role { get; set; } = string.Empty;

    [MaxLength(160)]
    public string Department { get; set; } = string.Empty;

    [MaxLength(64)]
    public string Shift { get; set; } = string.Empty;

    [MaxLength(32)]
    public string Status { get; set; } = "Active";

    [MaxLength(32)]
    public string? Mobile { get; set; }

    [MaxLength(32)]
    public string Created { get; set; } = string.Empty;

    [MaxLength(256)]
    public string PasswordHash { get; set; } = "12345";
}

[Table("staff_queries")]
public class StaffQueryEntity
{
    [Key]
    [MaxLength(128)]
    public string Id { get; set; } = string.Empty;

    [Column(TypeName = "jsonb")]
    public string PayloadJson { get; set; } = "{}";

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

[Table("machine_access_requests")]
public class MachineAccessRequestEntity
{
    [Key]
    [MaxLength(128)]
    public string Id { get; set; } = string.Empty;

    public int Machine { get; set; }

    [MaxLength(32)]
    public string Action { get; set; } = "Lock";

    [MaxLength(500)]
    public string Reason { get; set; } = string.Empty;

    [MaxLength(64)]
    public string CreatedAt { get; set; } = string.Empty;

    [MaxLength(32)]
    public string Status { get; set; } = "Pending";
}

[Table("patient_reports")]
public class PatientReportEntity
{
    [Key]
    [MaxLength(128)]
    public string Id { get; set; } = string.Empty;

    [Column(TypeName = "jsonb")]
    public string PayloadJson { get; set; } = "{}";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[Table("attention_rows")]
public class AttentionRowEntity
{
    [Key]
    [MaxLength(64)]
    public string Id { get; set; } = string.Empty;

    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(128)]
    public string Type { get; set; } = string.Empty;

    [MaxLength(160)]
    public string Schedule { get; set; } = string.Empty;

    [MaxLength(300)]
    public string Missing { get; set; } = string.Empty;

    [MaxLength(64)]
    public string Status { get; set; } = string.Empty;
}

[Table("app_state_blobs")]
public class AppStateBlobEntity
{
    [Key]
    [MaxLength(64)]
    public string Key { get; set; } = string.Empty;

    [Column(TypeName = "jsonb")]
    public string ValueJson { get; set; } = "[]";

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
