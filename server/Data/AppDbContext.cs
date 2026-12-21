using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata;
using server.Models;
using server.Services;

namespace server.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {
        }

        // 1. CONSOLIDATED DBSETS
        // Replaced Admins, Players, and Coaches with a single Users table.
        public DbSet<User> Users { get; set; }

        // SuperAdmin, OrganizationAdmin, Player, and Coach are TPH subtypes of User.
        // The Role column is the discriminator. Legacy Admin rows are migrated to SuperAdmin.
        public DbSet<Organization> Organizations { get; set; }
        public DbSet<Application> Applications { get; set; }
        public DbSet<ApplicationDocument> ApplicationDocuments { get; set; }
        public DbSet<PlayerNumberCounter> PlayerNumberCounters { get; set; }

        // 2. UNCHANGED DBSETS
        public DbSet<Match> Matches { get; set; }
        public DbSet<Team> Teams { get; set; }
        public DbSet<Tournament> Tournaments { get; set; }
        public DbSet<TournamentTeam> TournamentTeams { get; set; }
        public DbSet<MatchTeam> MatchTeams { get; set; }
        public DbSet<QrCode> Qrcodes { get; set; }
        public DbSet<News> News { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<User>(entity =>
            {
                entity.ToTable("Users");
                entity.HasIndex(u => u.Email).IsUnique();
                entity.HasIndex(u => u.PlayerNumber)
                    .IsUnique()
                    .HasFilter("[PlayerNumber] IS NOT NULL");

                entity.HasDiscriminator(u => u.Role)
                    .HasValue<Player>(RoleNames.Player)
                    .HasValue<Coach>(RoleNames.Coach)
                    .HasValue<SuperAdmin>(RoleNames.SuperAdmin)
                    .HasValue<OrganizationAdmin>(RoleNames.OrganizationAdmin);

                // Role changes (e.g., promoting an existing applicant during approval)
                // must be persistable through the same SaveChanges call.
                entity.Property(u => u.Role).Metadata.SetAfterSaveBehavior(PropertySaveBehavior.Save);

                entity.Property(u => u.OtherSports)
                    .HasConversion(
                        v => string.Join(',', v ?? new List<string?>()),
                        v => v.Split(',', StringSplitOptions.RemoveEmptyEntries)
                              .Select(s => (string?)s).ToList()
                    )
                    .Metadata.SetValueComparer(new ValueComparer<List<string?>>(
                        (left, right) => (left ?? new List<string?>()).SequenceEqual(right ?? new List<string?>()),
                        value => (value ?? new List<string?>()).Aggregate(
                            0,
                            (hash, item) => HashCode.Combine(hash, item == null ? 0 : item.GetHashCode())),
                        value => (value ?? new List<string?>()).ToList()));

                entity.HasOne(u => u.Organization)
                    .WithMany(o => o.Users)
                    .HasForeignKey(u => u.OrganizationID)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<Organization>(entity =>
            {
                entity.ToTable("Organizations");
                entity.HasIndex(o => o.Name).IsUnique();
                entity.HasIndex(o => o.Acronym)
                    .IsUnique()
                    .HasFilter("[Acronym] IS NOT NULL");
            });

            modelBuilder.Entity<Team>(entity =>
            {
                entity.HasOne(t => t.Organization)
                    .WithMany(o => o.Teams)
                    .HasForeignKey(t => t.OrganizationID)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<Application>(entity =>
            {
                entity.ToTable("Applications");
                entity.HasIndex(a => a.Status);
                entity.HasIndex(a => a.Type);
                entity.HasIndex(a => a.ApplicantFirebaseUid);
                entity.HasIndex(a => a.ApplicantEmail);

                entity.HasOne(a => a.ApplicantUser)
                    .WithMany()
                    .HasForeignKey(a => a.ApplicantUserID)
                    .OnDelete(DeleteBehavior.SetNull);

                entity.HasOne(a => a.Organization)
                    .WithMany()
                    .HasForeignKey(a => a.OrganizationID)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<ApplicationDocument>(entity =>
            {
                entity.ToTable("ApplicationDocuments");
                entity.HasOne(d => d.Application)
                    .WithMany(a => a.Documents)
                    .HasForeignKey(d => d.ApplicationID)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<PlayerNumberCounter>(entity =>
            {
                entity.ToTable("PlayerNumberCounters");
                entity.HasKey(c => c.Year);
                entity.Property(c => c.Year).ValueGeneratedNever();
            });

            modelBuilder.Entity<TournamentTeam>()
                .HasKey(tt => new { tt.TournamentID, tt.TeamID });

            modelBuilder.Entity<TournamentTeam>()
                .HasOne(tt => tt.Team)
                .WithMany(tt => tt.TournamentTeams)
                .HasForeignKey(tt => tt.TeamID)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<TournamentTeam>()
                .HasOne(tt => tt.Tournament)
                .WithMany(tt => tt.TournamentTeams)
                .HasForeignKey(tt => tt.TournamentID)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<MatchTeam>()
                .HasKey(mt => new { mt.MatchID, mt.TeamID });

            modelBuilder.Entity<MatchTeam>()
                .HasOne(mt => mt.Team)
                .WithMany(mt => mt.MatchTeams)
                .HasForeignKey(mt => mt.TeamID)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<MatchTeam>()
                .HasOne(mt => mt.Match)
                .WithMany(mt => mt.MatchTeams)
                .HasForeignKey(mt => mt.MatchID)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<Coach>()
              .HasOne(c => c.TeamAssigned)
              .WithOne(t => t.CoachAssigned)
              .HasForeignKey<Coach>(c => c.TeamID)
              .OnDelete(DeleteBehavior.ClientSetNull);

            modelBuilder.Entity<Player>()
                .HasOne(p => p.TeamAssigned)
                .WithMany(t => t.Players)
                .HasForeignKey(p => p.TeamID)
                .OnDelete(DeleteBehavior.ClientSetNull);

            modelBuilder.Entity<News>(entity =>
            {
                entity.HasKey(n => n.Id);

                entity.Property(n => n.Headline)
                    .IsRequired()
                    .HasMaxLength(128);

                entity.Property(n => n.Body)
                    .IsRequired()
                    .HasMaxLength(9999);

                entity.Property(n => n.CreatedAt)
                    .IsRequired()
                    .HasDefaultValueSql("GETUTCDATE()");

                entity.Property(n => n.UpdatedAt)
                    .IsRequired()
                    .HasDefaultValueSql("GETUTCDATE()");
            });
        }
    }
}
