using Microsoft.EntityFrameworkCore;
using TsrmDialysisApi.Models;

namespace TsrmDialysisApi.Data;

public class DialysisDbContext(DbContextOptions<DialysisDbContext> options) : DbContext(options)
{
    public DbSet<PatientEntity> Patients => Set<PatientEntity>();
    public DbSet<MachineEntity> Machines => Set<MachineEntity>();
    public DbSet<BookingEntity> Bookings => Set<BookingEntity>();
    public DbSet<EvidenceEntity> Evidences => Set<EvidenceEntity>();
    public DbSet<AuditLogEntity> AuditLogs => Set<AuditLogEntity>();
    public DbSet<PortalUserEntity> PortalUsers => Set<PortalUserEntity>();
    public DbSet<StaffQueryEntity> StaffQueries => Set<StaffQueryEntity>();
    public DbSet<MachineAccessRequestEntity> MachineAccessRequests => Set<MachineAccessRequestEntity>();
    public DbSet<PatientReportEntity> PatientReports => Set<PatientReportEntity>();
    public DbSet<AttentionRowEntity> AttentionRows => Set<AttentionRowEntity>();
    public DbSet<AppStateBlobEntity> StateBlobs => Set<AppStateBlobEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<PatientEntity>().HasIndex(p => p.Uhid);
        modelBuilder.Entity<PatientEntity>().HasIndex(p => p.Status);
        modelBuilder.Entity<BookingEntity>().HasIndex(b => new { b.Machine, b.Date });
        modelBuilder.Entity<MachineEntity>().HasIndex(m => m.Status);
        modelBuilder.Entity<PortalUserEntity>().HasIndex(u => u.Role);
    }
}
