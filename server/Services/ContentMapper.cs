using System.Text.Json;
using server.DTOs;
using server.Models;

namespace server.Services
{
    public static class ContentMapper
    {
        public static ContentOptionResponseDto ToOptionDto(ContentOption option)
        {
            return new ContentOptionResponseDto
            {
                OptionID = option.OptionID,
                Scope = option.Scope,
                Name = option.Name,
                Slug = option.Slug,
                Description = option.Description,
                Color = option.Color,
                SortOrder = option.SortOrder,
                IsActive = option.IsActive,
                CreatedAt = option.CreatedAt,
                UpdatedAt = option.UpdatedAt
            };
        }

        public static EventAdminResponseDto ToEventAdminDto(Tournament tournament, int registrationCount = 0)
        {
            return new EventAdminResponseDto
            {
                EventID = tournament.TournamentID ?? 0,
                Title = tournament.TournamentName ?? string.Empty,
                Description = tournament.Description,
                CategoryID = tournament.CategoryID,
                CategoryName = tournament.Category?.Name,
                CategoryColor = tournament.Category?.Color,
                Location = tournament.Location,
                StartDate = tournament.StartDate,
                EndDate = tournament.EndDate,
                CreatedAt = tournament.DateCreated,
                ImageUrl = tournament.ImageUrl,
                Status = tournament.Status,
                PublishedAt = tournament.PublishedAt,
                RegistrationEnabled = tournament.RegistrationEnabled,
                RegistrationDeadline = tournament.RegistrationDeadline,
                Duration = tournament.Duration,
                TournamentType = tournament.TournamentType,
                CreatedBy = tournament.CreatedBy,
                UpdatedAt = tournament.UpdatedAt,
                RegistrationCount = registrationCount
            };
        }

        public static PublicEventDto ToPublicEventDto(Tournament tournament, DateTime now)
        {
            return new PublicEventDto
            {
                EventID = tournament.TournamentID ?? 0,
                Title = tournament.TournamentName ?? string.Empty,
                Description = tournament.Description,
                CategoryName = tournament.Category?.Name,
                CategoryColor = tournament.Category?.Color,
                Location = tournament.Location,
                StartDate = tournament.StartDate,
                EndDate = tournament.EndDate,
                ImageUrl = tournament.ImageUrl,
                PublishedAt = tournament.PublishedAt,
                RegistrationEnabled = tournament.RegistrationEnabled,
                RegistrationDeadline = tournament.RegistrationDeadline,
                IsUpcoming = ContentHelpers.IsEventUpcoming(tournament, now)
            };
        }

        public static NewsAdminResponseDto ToNewsAdminDto(News news)
        {
            return new NewsAdminResponseDto
            {
                Id = news.Id,
                Headline = news.Headline,
                Excerpt = news.Excerpt,
                Body = news.Body,
                ImageUrl = news.ImageUrl,
                CategoryID = news.CategoryID,
                CategoryName = news.Category?.Name,
                CategoryColor = news.Category?.Color,
                Status = news.Status,
                PublishedAt = news.PublishedAt,
                Author = news.Author,
                CreatedBy = news.CreatedBy,
                IsFeatured = news.IsFeatured,
                CreatedAt = news.CreatedAt,
                UpdatedAt = news.UpdatedAt
            };
        }

        public static PublicNewsDto ToPublicNewsDto(News news, bool includeBody)
        {
            return new PublicNewsDto
            {
                Id = news.Id,
                Headline = news.Headline,
                Excerpt = string.IsNullOrWhiteSpace(news.Excerpt)
                    ? ContentHelpers.Truncate(news.Body, 220)
                    : news.Excerpt,
                Body = includeBody ? news.Body : null,
                ImageUrl = news.ImageUrl,
                CategoryName = news.Category?.Name,
                CategoryColor = news.Category?.Color,
                PublishedAt = news.PublishedAt,
                Author = news.Author,
                IsFeatured = news.IsFeatured
            };
        }

        public static GalleryItemResponseDto ToGalleryDto(GalleryImage image)
        {
            return new GalleryItemResponseDto
            {
                ImageID = image.ImageID,
                Title = image.Title,
                Caption = image.Caption,
                AltText = image.AltText,
                ImageUrl = image.ImageUrl,
                CategoryID = image.CategoryID,
                CategoryName = image.Category?.Name,
                CategoryColor = image.Category?.Color,
                Status = image.Status,
                PublishedAt = image.PublishedAt,
                SortOrder = image.SortOrder,
                ContentType = image.ContentType,
                ByteSize = image.ByteSize,
                UploadedBy = image.UploadedBy,
                UploadedAt = image.UploadedAt,
                UpdatedAt = image.UpdatedAt
            };
        }

        public static PublicGalleryImageDto ToPublicGalleryDto(GalleryImage image)
        {
            return new PublicGalleryImageDto
            {
                ImageID = image.ImageID,
                ImageUrl = image.ImageUrl,
                Title = image.Title,
                Caption = image.Caption,
                AltText = image.AltText,
                CategoryName = image.Category?.Name,
                UploadedAt = image.UploadedAt
            };
        }

        public static PublicStatisticAdminDto ToStatisticAdminDto(PublicStatistic statistic, string resolvedValue)
        {
            return new PublicStatisticAdminDto
            {
                StatisticID = statistic.StatisticID,
                Label = statistic.Label,
                Description = statistic.Description,
                Source = statistic.Source,
                SourceLabel = StatisticSources.GetLabel(statistic.Source),
                CustomValue = statistic.CustomValue,
                Suffix = statistic.Suffix,
                Icon = statistic.Icon,
                SortOrder = statistic.SortOrder,
                Status = statistic.Status,
                PublishedAt = statistic.PublishedAt,
                CreatedBy = statistic.CreatedBy,
                CreatedAt = statistic.CreatedAt,
                UpdatedAt = statistic.UpdatedAt,
                ResolvedValue = resolvedValue
            };
        }

        public static PublicStatisticDto ToPublicStatisticDto(PublicStatistic statistic, string value)
        {
            return new PublicStatisticDto
            {
                StatisticID = statistic.StatisticID,
                Label = statistic.Label,
                Description = statistic.Description,
                Source = statistic.Source,
                Value = value,
                Suffix = statistic.Suffix,
                Icon = statistic.Icon,
                SortOrder = statistic.SortOrder
            };
        }

        public static ContactChannelAdminDto ToChannelAdminDto(ContactChannel channel)
        {
            return new ContactChannelAdminDto
            {
                ChannelID = channel.ChannelID,
                Label = channel.Label,
                Value = channel.Value,
                Link = channel.Link,
                Icon = channel.Icon,
                DisplayType = channel.DisplayType,
                SortOrder = channel.SortOrder,
                Status = channel.Status,
                PublishedAt = channel.PublishedAt,
                CreatedAt = channel.CreatedAt,
                UpdatedAt = channel.UpdatedAt
            };
        }

        public static PublicContactChannelDto ToPublicChannelDto(ContactChannel channel)
        {
            return new PublicContactChannelDto
            {
                ChannelID = channel.ChannelID,
                Label = channel.Label,
                Value = channel.Value,
                Link = channel.Link,
                Icon = channel.Icon,
                DisplayType = channel.DisplayType,
                SortOrder = channel.SortOrder
            };
        }

        public static ContactInquiryAdminDto ToInquiryAdminDto(ContactInquiry inquiry)
        {
            return new ContactInquiryAdminDto
            {
                InquiryID = inquiry.InquiryID,
                Name = inquiry.Name,
                Email = inquiry.Email,
                Phone = inquiry.Phone,
                Subject = inquiry.Subject,
                Message = inquiry.Message,
                StatusOptionID = inquiry.StatusOptionID,
                StatusName = inquiry.StatusOption?.Name,
                StatusColor = inquiry.StatusOption?.Color,
                AdminNotes = inquiry.AdminNotes,
                HandledBy = inquiry.HandledBy,
                HandledAt = inquiry.HandledAt,
                CreatedAt = inquiry.CreatedAt,
                UpdatedAt = inquiry.UpdatedAt
            };
        }

        public static EventRegistrationResponseDto ToRegistrationDto(EventRegistration registration)
        {
            return new EventRegistrationResponseDto
            {
                RegistrationID = registration.RegistrationID,
                EventID = registration.TournamentID,
                EventTitle = registration.Tournament?.TournamentName ?? string.Empty,
                OrganizationID = registration.OrganizationID,
                OrganizationName = registration.Organization?.Name ?? string.Empty,
                StatusOptionID = registration.StatusOptionID,
                StatusName = registration.StatusOption?.Name,
                StatusColor = registration.StatusOption?.Color,
                Notes = registration.Notes,
                RegisteredBy = registration.RegisteredBy,
                RegisteredAt = registration.RegisteredAt,
                ReviewedBy = registration.ReviewedBy,
                ReviewedAt = registration.ReviewedAt,
                ReviewRemarks = registration.ReviewRemarks,
                UpdatedAt = registration.UpdatedAt,
                Players = registration.Players
                    .Select(player => new EventRegistrationPlayerDto
                    {
                        UserID = player.PlayerUserID,
                        FullName = player.Player == null
                            ? player.PlayerUserID
                            : string.Join(
                                " ",
                                new[]
                                {
                                    player.Player.FirstName,
                                    player.Player.MiddleName,
                                    player.Player.LastName,
                                    player.Player.Suffix
                                }.Where(part => !string.IsNullOrWhiteSpace(part))),
                        PlayerNumber = player.Player?.PlayerNumber
                    })
                    .ToList()
            };
        }
    }
}
