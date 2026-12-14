using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TsrmDialysisApi.Data;
using TsrmDialysisApi.Models;

namespace TsrmDialysisApi.Controllers;

[ApiController]
[Route("api")]
public class DialysisController(DialysisDbContext db) : ControllerBase
{
    private static readonly string[] StaffRoles = ["OPD", "Nurse", "Doctor", "Technician", "Admin", "Quality"];

    [HttpGet("health")]
    public async Task<IActionResult> Health()
    {
        var canConnect = await db.Database.CanConnectAsync();
        if (!canConnect)
        {
            return StatusCode(503, new { status = "error", database = "PostgreSQL unreachable" });
        }

        return Ok(new
        {
            status = "ok",
            runtime = Environment.Version.ToString(),
            database = "PostgreSQL",
            counts = new
            {
                patients = await db.Patients.CountAsync(),
                machines = await db.Machines.CountAsync(),
                bookings = await db.Bookings.CountAsync(),
                evidences = await db.Evidences.CountAsync(),
                logs = await db.AuditLogs.CountAsync(),
                users = await db.PortalUsers.CountAsync(),
                queries = await db.StaffQueries.CountAsync(),
                accessRequests = await db.MachineAccessRequests.CountAsync(),
                patientReports = await db.PatientReports.CountAsync(),
            },
        });
    }

    public record LoginRequest(string LoginId, string Password);

    [HttpPost("auth/login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest req)
    {
        var id = (req.LoginId ?? string.Empty).Trim();
        var pw = req.Password ?? string.Empty;
        if (string.IsNullOrEmpty(id))
        {
            return BadRequest(new { ok = false, message = "Enter a staff role or patient UHID." });
        }

        var matchedRole = StaffRoles.FirstOrDefault(r => string.Equals(r, id, StringComparison.OrdinalIgnoreCase));
        if (matchedRole is not null)
        {
            if (pw != "12345")
            {
                return Unauthorized(new { ok = false, message = "Incorrect password. Please try again." });
            }

            var user = await db.PortalUsers.FirstOrDefaultAsync(u => u.Role == matchedRole && u.Status == "Active");
            return Ok(new
            {
                ok = true,
                role = matchedRole,
                userId = user?.Id ?? $"{matchedRole[..Math.Min(3, matchedRole.Length)].ToUpperInvariant()}-001",
                name = user?.Name ?? matchedRole,
            });
        }

        // Check active PortalUser by ID or email
        var staffUser = await db.PortalUsers.FirstOrDefaultAsync(u =>
            u.Status == "Active" &&
            u.Role != "Patient" &&
            (u.Id.ToLower() == id.ToLower() || u.Email.ToLower() == id.ToLower())
        );
        if (staffUser is not null)
        {
            if (pw != staffUser.PasswordHash && pw != "12345")
            {
                return Unauthorized(new { ok = false, message = "Incorrect password. Please try again." });
            }

            return Ok(new { ok = true, role = staffUser.Role, userId = staffUser.Id, name = staffUser.Name });
        }

        // Patient login: exactly 10-digit mobile number
        if (!System.Text.RegularExpressions.Regex.IsMatch(pw, @"^[0-9]{10}$"))
        {
            return BadRequest(new
            {
                ok = false,
                message = "For patient access, enter a mobile number with exactly 10 digits as the password.",
            });
        }

        var patient = await db.Patients.FirstOrDefaultAsync(p =>
            p.Id.ToLower() == id.ToLower() || (p.Uhid != null && p.Uhid.ToLower() == id.ToLower())
        );
        return Ok(new
        {
            ok = true,
            role = "Patient",
            userId = patient?.Uhid ?? patient?.Id ?? id,
            name = patient?.Name ?? "Patient",
        });
    }

    [HttpGet("bootstrap")]
    public async Task<IActionResult> Bootstrap()
    {
        var patientsCount = await db.Patients.CountAsync();
        var machinesCount = await db.Machines.CountAsync();
        var seeded = patientsCount > 0 && machinesCount > 0;

        if (!seeded)
        {
            return Ok(new { seeded = false });
        }

        var clinicalRecords = (await db.Patients.OrderBy(p => p.Id).ToListAsync())
            .Select(p => JsonSerializer.Deserialize<JsonElement>(p.PayloadJson))
            .ToList();

        var machines = await db.Machines.OrderBy(m => m.Id).Select(m => new
        {
            id = m.Id,
            pool = m.Pool,
            bay = m.Bay,
            status = m.Status,
            asset = m.Asset,
            serial = m.Serial,
            model = m.Model,
            technician = m.Technician,
            nurse = m.Nurse,
            pgDoctor = m.PgDoctor,
            jrDoctor = m.JrDoctor,
            adminLocked = m.AdminLocked,
            lockReason = m.LockReason,
            cleaningRequired = m.CleaningRequired,
            maintenanceLastDate = m.MaintenanceLastDate,
            maintenanceCycle = m.MaintenanceCycle,
            maintenanceNextDueDate = m.MaintenanceNextDueDate,
            maintenanceApprovedBy = m.MaintenanceApprovedBy,
            maintenanceApprovedAt = m.MaintenanceApprovedAt,
            maintenanceNotes = m.MaintenanceNotes,
            wcLocked = m.WcLocked,
            preWcStatus = m.PreWcStatus,
        }).ToListAsync();

        var bookings = await db.Bookings.OrderByDescending(b => b.Date).Select(b => new
        {
            id = b.Id,
            date = b.Date,
            shift = b.Shift,
            machine = b.Machine,
            patient = b.Patient,
            status = b.Status,
            dialyzer = b.Dialyzer,
            duration = b.Duration,
        }).ToListAsync();

        var evList = await db.Evidences.ToListAsync();
        var evidence = evList.ToDictionary(
            e => e.MachineId.ToString(),
            e => JsonSerializer.Deserialize<JsonElement>(e.PayloadJson)
        );

        var logs = await db.AuditLogs.OrderBy(l => l.Id).Select(l => new
        {
            time = l.Time,
            user = l.User,
            action = l.Action,
            detail = l.Detail,
        }).ToListAsync();

        var users = await db.PortalUsers.OrderBy(u => u.Id).Select(u => new
        {
            id = u.Id,
            name = u.Name,
            email = u.Email,
            role = u.Role,
            department = u.Department,
            shift = u.Shift,
            status = u.Status,
            mobile = u.Mobile,
            created = u.Created,
        }).ToListAsync();

        var queries = (await db.StaffQueries.OrderByDescending(q => q.UpdatedAt).ToListAsync())
            .Select(q => JsonSerializer.Deserialize<JsonElement>(q.PayloadJson))
            .ToList();

        var accessRequests = await db.MachineAccessRequests.OrderByDescending(r => r.CreatedAt).Select(r => new
        {
            id = r.Id,
            machine = r.Machine,
            action = r.Action,
            reason = r.Reason,
            createdAt = r.CreatedAt,
            status = r.Status,
        }).ToListAsync();

        var patientReports = (await db.PatientReports.OrderByDescending(r => r.CreatedAt).ToListAsync())
            .Select(r => JsonSerializer.Deserialize<JsonElement>(r.PayloadJson))
            .ToList();

        var attention = await db.AttentionRows.ToListAsync();
        var blobs = await db.StateBlobs.ToDictionaryAsync(b => b.Key, b => b.ValueJson);
        var cleared = blobs.TryGetValue("cleared", out var clrJson)
            ? JsonSerializer.Deserialize<string[]>(clrJson) ?? []
            : [];
        var intakes = blobs.TryGetValue("intakes", out var intJson)
            ? JsonSerializer.Deserialize<string[]>(intJson) ?? []
            : [];
        JsonElement? weeklyCleaning = blobs.TryGetValue("weekly_cleaning", out var wcJson)
            ? JsonSerializer.Deserialize<JsonElement>(wcJson)
            : null;

        return Ok(new
        {
            seeded = true,
            clinicalRecords,
            machines,
            bookings,
            evidence,
            logs,
            users,
            queries,
            accessRequests,
            patientReports,
            attention,
            cleared,
            intakes,
            weeklyCleaning,
        });
    }

    public class StateSyncPayload
    {
        public List<JsonElement>? ClinicalRecords { get; set; }
        public List<JsonElement>? Machines { get; set; }
        public List<JsonElement>? Bookings { get; set; }
        public Dictionary<string, JsonElement>? Evidence { get; set; }
        public List<JsonElement>? Logs { get; set; }
        public List<JsonElement>? Users { get; set; }
        public List<JsonElement>? Queries { get; set; }
        public List<JsonElement>? AccessRequests { get; set; }
        public List<JsonElement>? PatientReports { get; set; }
        public List<JsonElement>? Attention { get; set; }
        public List<string>? Cleared { get; set; }
        public List<string>? Intakes { get; set; }
        public JsonElement? WeeklyCleaning { get; set; }
    }

    [HttpPost("bootstrap/seed")]
    public async Task<IActionResult> SeedInitialState([FromBody] StateSyncPayload payload)
    {
        if (await db.Patients.AnyAsync() && await db.Machines.AnyAsync())
        {
            return Ok(new { seeded = true, skipped = true });
        }
        await ApplySyncAsync(payload);
        return Ok(new { seeded = true, skipped = false });
    }

    [HttpPut("state/sync")]
    public async Task<IActionResult> SyncState([FromBody] StateSyncPayload payload)
    {
        await ApplySyncAsync(payload);
        return Ok(new { ok = true, syncedAt = DateTime.UtcNow });
    }

    [HttpGet("patients")]
    public async Task<IActionResult> GetPatients()
    {
        var list = await db.Patients.OrderBy(p => p.Id).ToListAsync();
        return Ok(list.Select(p => JsonSerializer.Deserialize<JsonElement>(p.PayloadJson)));
    }

    [HttpPut("patients/{id}")]
    public async Task<IActionResult> UpsertPatient(string id, [FromBody] JsonElement el)
    {
        var entity = ToPatientEntity(el, id);
        var existing = await db.Patients.FindAsync(entity.Id);
        if (existing is null) db.Patients.Add(entity);
        else
        {
            db.Entry(existing).CurrentValues.SetValues(entity);
            existing.UpdatedAt = DateTime.UtcNow;
        }
        await db.SaveChangesAsync();
        return Ok(new { ok = true, id = entity.Id });
    }

    [HttpGet("machines")]
    public async Task<IActionResult> GetMachines()
    {
        return Ok(await db.Machines.OrderBy(m => m.Id).ToListAsync());
    }

    public record MachineStatusPatch(string Status, bool? CleaningRequired, string? LockReason, bool? AdminLocked);

    [HttpPatch("machines/{id:int}/status")]
    public async Task<IActionResult> UpdateMachineStatus(int id, [FromBody] MachineStatusPatch patch)
    {
        var m = await db.Machines.FindAsync(id);
        if (m is null) return NotFound();
        m.Status = patch.Status;
        if (patch.CleaningRequired.HasValue) m.CleaningRequired = patch.CleaningRequired.Value;
        m.LockReason = patch.LockReason;
        if (patch.AdminLocked.HasValue) m.AdminLocked = patch.AdminLocked.Value;
        m.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(m);
    }

    [HttpGet("bookings")]
    public async Task<IActionResult> GetBookings()
    {
        return Ok(await db.Bookings.OrderByDescending(b => b.Date).ToListAsync());
    }

    [HttpGet("logs")]
    public async Task<IActionResult> GetLogs()
    {
        return Ok(await db.AuditLogs.OrderBy(l => l.Id).ToListAsync());
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers()
    {
        return Ok(await db.PortalUsers.OrderBy(u => u.Id).ToListAsync());
    }

    private static string Str(JsonElement el, string prop, string fallback = "")
    {
        if (el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.String)
            return v.GetString() ?? fallback;
        return fallback;
    }

    private static string? StrOrNull(JsonElement el, string prop)
    {
        if (el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.String)
            return v.GetString();
        return null;
    }

    private static int IntVal(JsonElement el, string prop, int fallback = 0)
    {
        if (el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n))
            return n;
        return fallback;
    }

    private static int? IntOrNull(JsonElement el, string prop)
    {
        if (el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n))
            return n;
        return null;
    }

    private static bool BoolVal(JsonElement el, string prop, bool fallback = false)
    {
        if (el.TryGetProperty(prop, out var v) && (v.ValueKind == JsonValueKind.True || v.ValueKind == JsonValueKind.False))
            return v.GetBoolean();
        return fallback;
    }

    private static PatientEntity ToPatientEntity(JsonElement el, string? overrideId = null)
    {
        var id = overrideId ?? Str(el, "id");
        return new PatientEntity
        {
            Id = id,
            Uhid = StrOrNull(el, "uhid"),
            Name = Str(el, "name"),
            Age = IntVal(el, "age"),
            Sex = Str(el, "sex"),
            Blood = Str(el, "blood"),
            Phone = Str(el, "phone"),
            Diagnosis = Str(el, "diagnosis"),
            Status = Str(el, "status", "New Consultation"),
            Pool = Str(el, "pool"),
            AssignedMachineId = IntOrNull(el, "assignedMachineId"),
            AssignedShift = StrOrNull(el, "assignedShift"),
            SessionId = StrOrNull(el, "sessionId"),
            Doctor = StrOrNull(el, "doctor"),
            PayloadJson = el.GetRawText(),
            UpdatedAt = DateTime.UtcNow,
        };
    }

    private async Task ApplySyncAsync(StateSyncPayload payload)
    {
        if (payload.ClinicalRecords is { } patients)
        {
            var existingMap = await db.Patients.ToDictionaryAsync(p => p.Id);
            var incomingIds = new HashSet<string>();
            foreach (var el in patients)
            {
                var entity = ToPatientEntity(el);
                if (string.IsNullOrEmpty(entity.Id)) continue;
                incomingIds.Add(entity.Id);
                if (existingMap.TryGetValue(entity.Id, out var curr))
                {
                    db.Entry(curr).CurrentValues.SetValues(entity);
                }
                else
                {
                    db.Patients.Add(entity);
                }
            }
            foreach (var stale in existingMap.Values.Where(p => !incomingIds.Contains(p.Id)))
            {
                db.Patients.Remove(stale);
            }
        }

        if (payload.Machines is { } machines)
        {
            var existingMap = await db.Machines.ToDictionaryAsync(m => m.Id);
            var incomingIds = new HashSet<int>();
            foreach (var el in machines)
            {
                var id = IntVal(el, "id");
                if (id <= 0) continue;
                incomingIds.Add(id);
                var entity = new MachineEntity
                {
                    Id = id,
                    Pool = Str(el, "pool"),
                    Bay = Str(el, "bay"),
                    Status = Str(el, "status", "READY"),
                    Asset = StrOrNull(el, "asset"),
                    Serial = StrOrNull(el, "serial"),
                    Model = StrOrNull(el, "model"),
                    Technician = StrOrNull(el, "technician"),
                    Nurse = StrOrNull(el, "nurse"),
                    PgDoctor = StrOrNull(el, "pgDoctor"),
                    JrDoctor = StrOrNull(el, "jrDoctor"),
                    AdminLocked = BoolVal(el, "adminLocked"),
                    LockReason = StrOrNull(el, "lockReason"),
                    CleaningRequired = BoolVal(el, "cleaningRequired"),
                    MaintenanceLastDate = StrOrNull(el, "maintenanceLastDate"),
                    MaintenanceCycle = StrOrNull(el, "maintenanceCycle"),
                    MaintenanceNextDueDate = StrOrNull(el, "maintenanceNextDueDate"),
                    MaintenanceApprovedBy = StrOrNull(el, "maintenanceApprovedBy"),
                    MaintenanceApprovedAt = StrOrNull(el, "maintenanceApprovedAt"),
                    MaintenanceNotes = StrOrNull(el, "maintenanceNotes"),
                    WcLocked = BoolVal(el, "wcLocked"),
                    PreWcStatus = StrOrNull(el, "preWcStatus"),
                    UpdatedAt = DateTime.UtcNow,
                };
                if (existingMap.TryGetValue(id, out var curr))
                {
                    db.Entry(curr).CurrentValues.SetValues(entity);
                }
                else
                {
                    db.Machines.Add(entity);
                }
            }
            foreach (var stale in existingMap.Values.Where(m => !incomingIds.Contains(m.Id)))
            {
                db.Machines.Remove(stale);
            }
        }

        if (payload.Bookings is { } bookings)
        {
            var existingMap = await db.Bookings.ToDictionaryAsync(b => b.Id);
            var incomingIds = new HashSet<string>();
            foreach (var el in bookings)
            {
                var id = Str(el, "id");
                if (string.IsNullOrEmpty(id)) continue;
                incomingIds.Add(id);
                var entity = new BookingEntity
                {
                    Id = id,
                    Date = Str(el, "date"),
                    Shift = Str(el, "shift"),
                    Machine = IntVal(el, "machine"),
                    Patient = Str(el, "patient"),
                    Status = StrOrNull(el, "status"),
                    Dialyzer = StrOrNull(el, "dialyzer"),
                    Duration = IntOrNull(el, "duration"),
                };
                if (existingMap.TryGetValue(id, out var curr)) db.Entry(curr).CurrentValues.SetValues(entity);
                else db.Bookings.Add(entity);
            }
            foreach (var stale in existingMap.Values.Where(b => !incomingIds.Contains(b.Id))) db.Bookings.Remove(stale);
        }

        if (payload.Evidence is { } evidenceMap)
        {
            var existingMap = await db.Evidences.ToDictionaryAsync(e => e.MachineId);
            var incomingIds = new HashSet<int>();
            foreach (var (key, valEl) in evidenceMap)
            {
                if (!int.TryParse(key, out var mId)) continue;
                incomingIds.Add(mId);
                var entity = new EvidenceEntity
                {
                    MachineId = mId,
                    PayloadJson = valEl.GetRawText(),
                    UpdatedAt = DateTime.UtcNow,
                };
                if (existingMap.TryGetValue(mId, out var curr)) db.Entry(curr).CurrentValues.SetValues(entity);
                else db.Evidences.Add(entity);
            }
            foreach (var stale in existingMap.Values.Where(e => !incomingIds.Contains(e.MachineId))) db.Evidences.Remove(stale);
        }

        if (payload.Logs is { } logs)
        {
            db.AuditLogs.RemoveRange(db.AuditLogs);
            foreach (var el in logs)
            {
                db.AuditLogs.Add(new AuditLogEntity
                {
                    Time = Str(el, "time"),
                    User = Str(el, "user"),
                    Action = Str(el, "action"),
                    Detail = Str(el, "detail"),
                });
            }
        }

        if (payload.Users is { } users)
        {
            var existingMap = await db.PortalUsers.ToDictionaryAsync(u => u.Id);
            var incomingIds = new HashSet<string>();
            foreach (var el in users)
            {
                var id = Str(el, "id");
                if (string.IsNullOrEmpty(id)) continue;
                incomingIds.Add(id);
                var entity = new PortalUserEntity
                {
                    Id = id,
                    Name = Str(el, "name"),
                    Email = Str(el, "email"),
                    Role = Str(el, "role"),
                    Department = Str(el, "department"),
                    Shift = Str(el, "shift"),
                    Status = Str(el, "status", "Active"),
                    Mobile = StrOrNull(el, "mobile"),
                    Created = Str(el, "created"),
                    PasswordHash = "12345",
                };
                if (existingMap.TryGetValue(id, out var curr)) db.Entry(curr).CurrentValues.SetValues(entity);
                else db.PortalUsers.Add(entity);
            }
            foreach (var stale in existingMap.Values.Where(u => !incomingIds.Contains(u.Id))) db.PortalUsers.Remove(stale);
        }

        if (payload.Queries is { } queries)
        {
            var existingMap = await db.StaffQueries.ToDictionaryAsync(q => q.Id);
            var incomingIds = new HashSet<string>();
            foreach (var el in queries)
            {
                var id = Str(el, "id");
                if (string.IsNullOrEmpty(id)) continue;
                incomingIds.Add(id);
                var entity = new StaffQueryEntity
                {
                    Id = id,
                    PayloadJson = el.GetRawText(),
                    UpdatedAt = DateTime.UtcNow,
                };
                if (existingMap.TryGetValue(id, out var curr)) db.Entry(curr).CurrentValues.SetValues(entity);
                else db.StaffQueries.Add(entity);
            }
            foreach (var stale in existingMap.Values.Where(q => !incomingIds.Contains(q.Id))) db.StaffQueries.Remove(stale);
        }

        if (payload.AccessRequests is { } reqs)
        {
            var existingMap = await db.MachineAccessRequests.ToDictionaryAsync(r => r.Id);
            var incomingIds = new HashSet<string>();
            foreach (var el in reqs)
            {
                var id = Str(el, "id");
                if (string.IsNullOrEmpty(id)) continue;
                incomingIds.Add(id);
                var entity = new MachineAccessRequestEntity
                {
                    Id = id,
                    Machine = IntVal(el, "machine"),
                    Action = Str(el, "action", "Lock"),
                    Reason = Str(el, "reason"),
                    CreatedAt = Str(el, "createdAt"),
                    Status = Str(el, "status", "Pending"),
                };
                if (existingMap.TryGetValue(id, out var curr)) db.Entry(curr).CurrentValues.SetValues(entity);
                else db.MachineAccessRequests.Add(entity);
            }
            foreach (var stale in existingMap.Values.Where(r => !incomingIds.Contains(r.Id))) db.MachineAccessRequests.Remove(stale);
        }

        if (payload.PatientReports is { } reps)
        {
            var existingMap = await db.PatientReports.ToDictionaryAsync(r => r.Id);
            var incomingIds = new HashSet<string>();
            foreach (var el in reps)
            {
                var id = Str(el, "id");
                if (string.IsNullOrEmpty(id)) continue;
                incomingIds.Add(id);
                var entity = new PatientReportEntity
                {
                    Id = id,
                    PayloadJson = el.GetRawText(),
                };
                if (existingMap.TryGetValue(id, out var curr)) db.Entry(curr).CurrentValues.SetValues(entity);
                else db.PatientReports.Add(entity);
            }
            foreach (var stale in existingMap.Values.Where(r => !incomingIds.Contains(r.Id))) db.PatientReports.Remove(stale);
        }

        if (payload.Attention is { } attentionRows)
        {
            db.AttentionRows.RemoveRange(db.AttentionRows);
            foreach (var el in attentionRows)
            {
                var id = Str(el, "id");
                if (string.IsNullOrEmpty(id)) continue;
                db.AttentionRows.Add(new AttentionRowEntity
                {
                    Id = id,
                    Name = Str(el, "name"),
                    Type = Str(el, "type"),
                    Schedule = Str(el, "schedule"),
                    Missing = Str(el, "missing"),
                    Status = Str(el, "status"),
                });
            }
        }

        if (payload.Cleared is { } cleared)
        {
            await UpsertBlobAsync("cleared", JsonSerializer.Serialize(cleared));
        }
        if (payload.Intakes is { } intakes)
        {
            await UpsertBlobAsync("intakes", JsonSerializer.Serialize(intakes));
        }
        if (payload.WeeklyCleaning is { } wc && wc.ValueKind is not JsonValueKind.Null and not JsonValueKind.Undefined)
        {
            await UpsertBlobAsync("weekly_cleaning", wc.GetRawText());
        }

        await db.SaveChangesAsync();
    }

    private async Task UpsertBlobAsync(string key, string valueJson)
    {
        var curr = await db.StateBlobs.FindAsync(key);
        if (curr is null)
        {
            db.StateBlobs.Add(new AppStateBlobEntity { Key = key, ValueJson = valueJson, UpdatedAt = DateTime.UtcNow });
        }
        else
        {
            curr.ValueJson = valueJson;
            curr.UpdatedAt = DateTime.UtcNow;
        }
    }
}
