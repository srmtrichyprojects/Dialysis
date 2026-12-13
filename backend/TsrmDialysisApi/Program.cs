using Microsoft.EntityFrameworkCore;
using Npgsql;
using TsrmDialysisApi.Data;

var builder = WebApplication.CreateBuilder(args);

var connString =
    builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Host=127.0.0.1;Port=5432;Database=tsrm_dialysis;Username=postgres;Password=postgres";

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddDbContext<DialysisDbContext>(options => options.UseNpgsql(connString));
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngular", policy =>
        policy
            .WithOrigins("http://localhost:4200", "http://127.0.0.1:4200", "http://localhost:8443")
            .AllowAnyHeader()
            .AllowAnyMethod()
    );
});

builder.WebHost.UseUrls("http://127.0.0.1:5080");

var app = builder.Build();

// Ensure target PostgreSQL database & tables exist on boot
await EnsurePostgresDatabaseAndSchemaAsync(connString, app.Services);

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("AllowAngular");
app.UseAuthorization();
app.MapControllers();
app.Run();

static async Task EnsurePostgresDatabaseAndSchemaAsync(string connString, IServiceProvider services)
{
    var csb = new NpgsqlConnectionStringBuilder(connString);
    var targetDb = string.IsNullOrWhiteSpace(csb.Database) ? "tsrm_dialysis" : csb.Database;
    var adminCsb = new NpgsqlConnectionStringBuilder(connString) { Database = "postgres" };

    await using (var adminConn = new NpgsqlConnection(adminCsb.ConnectionString))
    {
        await adminConn.OpenAsync();
        await using var checkCmd = new NpgsqlCommand("SELECT 1 FROM pg_database WHERE datname = @name", adminConn);
        checkCmd.Parameters.AddWithValue("name", targetDb);
        var exists = await checkCmd.ExecuteScalarAsync() is not null;
        if (!exists)
        {
            var safeDb = targetDb.Replace("\"", "\"\"");
            await using var createCmd = new NpgsqlCommand($"CREATE DATABASE \"{safeDb}\"", adminConn);
            await createCmd.ExecuteNonQueryAsync();
        }
    }

    using var scope = services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<DialysisDbContext>();
    await db.Database.EnsureCreatedAsync();
}
