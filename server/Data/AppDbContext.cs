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
        public DbSet<ContentOption> ContentOptions { get; set; }
        public DbSet<EventRegistration> EventRegistrations { get; set; }
        public DbSet<EventRegistrationPlayer> EventRegistrationPlayers { get; set; }
        public DbSet<PublicStatistic> PublicStatistics { get; set; }
        public DbSet<ContactChannel> ContactChannels { get; set; }
        public DbSet<ContactInquiry> ContactInquiries { get; set; }
        public DbSet<GalleryImage> GalleryImages { get; set; }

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

            modelBuilder.Entity<QrCode>(entity =>
            {
                entity.ToTable("Qrcodes");
                entity.HasKey(q => q.SecurityToken);
                entity.Property(q => q.EntityType).HasMaxLength(50);
                entity.Property(q => q.Data).HasMaxLength(200);
                entity.Property(q => q.CreatedByEmail).HasMaxLength(256);
                entity.Property(q => q.ContentJson).HasColumnType("nvarchar(max)");
                entity.Property(q => q.ContentVersion).HasDefaultValue(0);
                entity.Property(q => q.CreatedAt).HasDefaultValueSql("GETUTCDATE()");
                entity.HasIndex(q => q.Data)
                    .IsUnique()
                    .HasFilter("[Data] IS NOT NULL");
            });

            modelBuilder.Entity<ContentOption>(entity =>
            {
                entity.ToTable("ContentOptions");
                entity.HasIndex(o => new { o.Scope, o.Slug }).IsUnique();
                entity.HasIndex(o => new { o.Scope, o.Name }).IsUnique();
                entity.HasIndex(o => o.Scope);
                entity.Property(o => o.Scope).HasMaxLength(30).IsRequired();
                entity.Property(o => o.Name).HasMaxLength(100).IsRequired();
                entity.Property(o => o.Slug).HasMaxLength(100).IsRequired();
                entity.Property(o => o.Description).HasMaxLength(500);
                entity.Property(o => o.Color).HasMaxLength(20);
            });

            modelBuilder.Entity<Tournament>(entity =>
            {
                entity.ToTable("Tournaments");
                entity.HasIndex(t => t.Status);
                entity.HasIndex(t => t.CategoryID);
                entity.HasIndex(t => t.StartDate);
                entity.Property(t => t.TournamentName).HasMaxLength(200).IsRequired();
                entity.Property(t => t.TournamentType).HasMaxLength(100).IsRequired();
                entity.Property(t => t.Description).HasMaxLength(4000);
                entity.Property(t => t.Location).HasMaxLength(250);
                entity.Property(t => t.ImageUrl).HasMaxLength(500);
                entity.Property(t => t.Status).HasMaxLength(20).IsRequired();
                entity.Property(t => t.CreatedBy).HasMaxLength(128);

                entity.HasOne(t => t.Category)
                    .WithMany()
                    .HasForeignKey(t => t.CategoryID)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<EventRegistration>(entity =>
            {
                entity.ToTable("EventRegistrations");
                entity.HasIndex(r => new { r.TournamentID, r.OrganizationID }).IsUnique();
                entity.HasIndex(r => r.StatusOptionID);
                entity.HasIndex(r => r.OrganizationID);

                entity.HasOne(r => r.Tournament)
                    .WithMany(t => t.Registrations)
                    .HasForeignKey(r => r.TournamentID)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(r => r.Organization)
                    .WithMany()
                    .HasForeignKey(r => r.OrganizationID)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(r => r.StatusOption)
                    .WithMany()
                    .HasForeignKey(r => r.StatusOptionID)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<EventRegistrationPlayer>(entity =>
            {
                entity.ToTable("EventRegistrationPlayers");
                entity.HasIndex(p => new { p.RegistrationID, p.PlayerUserID }).IsUnique();
                entity.HasIndex(p => p.PlayerUserID);

                entity.HasOne(p => p.Registration)
                    .WithMany(r => r.Players)
                    .HasForeignKey(p => p.RegistrationID)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(p => p.Player)
                    .WithMany()
                    .HasForeignKey(p => p.PlayerUserID)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<GalleryImage>(entity =>
            {
                entity.ToTable("GalleryImages");
                entity.HasIndex(g => g.Status);
                entity.HasIndex(g => g.CategoryID);
                entity.HasIndex(g => g.SortOrder);
                entity.Property(g => g.Title).HasMaxLength(200).IsRequired();
                entity.Property(g => g.AltText).HasMaxLength(250).IsRequired();
                entity.Property(g => g.ImageUrl).HasMaxLength(1000).IsRequired();
                entity.Property(g => g.StoragePath).HasMaxLength(500);
                entity.Property(g => g.ContentType).HasMaxLength(100);
                entity.Property(g => g.Status).HasMaxLength(20).IsRequired();
                entity.Property(g => g.UploadedBy).HasMaxLength(128);

                entity.HasOne(g => g.Category)
                    .WithMany()
                    .HasForeignKey(g => g.CategoryID)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<PublicStatistic>(entity =>
            {
                entity.ToTable("PublicStatistics");
                entity.HasIndex(s => s.Status);
                entity.HasIndex(s => s.SortOrder);
                entity.Property(s => s.Label).HasMaxLength(100).IsRequired();
                entity.Property(s => s.Description).HasMaxLength(250);
                entity.Property(s => s.Source).HasMaxLength(40).IsRequired();
                entity.Property(s => s.CustomValue).HasMaxLength(50);
                entity.Property(s => s.Suffix).HasMaxLength(20);
                entity.Property(s => s.Icon).HasMaxLength(50);
                entity.Property(s => s.Status).HasMaxLength(20).IsRequired();
                entity.Property(s => s.CreatedBy).HasMaxLength(128);
            });

            modelBuilder.Entity<ContactChannel>(entity =>
            {
                entity.ToTable("ContactChannels");
                entity.HasIndex(c => c.Status);
                entity.HasIndex(c => c.SortOrder);
                entity.Property(c => c.Label).HasMaxLength(100).IsRequired();
                entity.Property(c => c.Value).HasMaxLength(500).IsRequired();
                entity.Property(c => c.Link).HasMaxLength(500);
                entity.Property(c => c.Icon).HasMaxLength(50);
                entity.Property(c => c.DisplayType).HasMaxLength(20).IsRequired();
                entity.Property(c => c.Status).HasMaxLength(20).IsRequired();
            });

            modelBuilder.Entity<ContactInquiry>(entity =>
            {
                entity.ToTable("ContactInquiries");
                entity.HasIndex(i => i.StatusOptionID);
                entity.HasIndex(i => i.CreatedAt);
                entity.HasIndex(i => i.Email);
                entity.Property(i => i.Name).HasMaxLength(100).IsRequired();
                entity.Property(i => i.Email).HasMaxLength(100).IsRequired();
                entity.Property(i => i.Phone).HasMaxLength(20);
                entity.Property(i => i.Subject).HasMaxLength(150).IsRequired();
                entity.Property(i => i.Message).HasMaxLength(4000).IsRequired();
                entity.Property(i => i.AdminNotes).HasMaxLength(2000);
                entity.Property(i => i.HandledBy).HasMaxLength(128);

                entity.HasOne(i => i.StatusOption)
                    .WithMany()
                    .HasForeignKey(i => i.StatusOptionID)
                    .OnDelete(DeleteBehavior.SetNull);
            });

            modelBuilder.Entity<News>(entity =>
            {
                entity.HasKey(n => n.Id);

                entity.Property(n => n.Headline)
                    .IsRequired()
                    .HasMaxLength(200);

                entity.Property(n => n.Excerpt)
                    .HasMaxLength(500);

                entity.Property(n => n.Body)
                    .IsRequired()
                    .HasMaxLength(9999);

                entity.Property(n => n.ImageUrl)
                    .HasMaxLength(500);

                entity.Property(n => n.Status)
                    .IsRequired()
                    .HasMaxLength(20);

                entity.Property(n => n.Author)
                    .HasMaxLength(128);

                entity.Property(n => n.CreatedBy)
                    .HasMaxLength(128);

                entity.HasIndex(n => n.Status);
                entity.HasIndex(n => n.PublishedAt);
                entity.HasIndex(n => n.CategoryID);

                entity.HasOne(n => n.Category)
                    .WithMany()
                    .HasForeignKey(n => n.CategoryID)
                    .OnDelete(DeleteBehavior.SetNull);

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
