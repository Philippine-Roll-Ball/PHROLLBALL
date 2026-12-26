using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using server.Data;

namespace server.Services
{
    public interface IPlayerNumberGenerator
    {
        Task<string> GenerateAsync(CancellationToken cancellationToken = default);
    }

    /// <summary>
    /// Allocates sequential, non-reusable player numbers in the format
    /// PRBA-P-{year}-{sequence:D6}. The counter update is atomic under HOLDLOCK.
    /// </summary>
    public sealed class SqlServerPlayerNumberGenerator : IPlayerNumberGenerator
    {
        private readonly AppDbContext _context;

        public SqlServerPlayerNumberGenerator(AppDbContext context)
        {
            _context = context;
        }

        public async Task<string> GenerateAsync(CancellationToken cancellationToken = default)
        {
            var year = DateTime.UtcNow.Year;
            var connection = _context.Database.GetDbConnection();
            var wasClosed = connection.State == ConnectionState.Closed;

            if (wasClosed)
            {
                await _context.Database.OpenConnectionAsync(cancellationToken);
            }

            try
            {
                await using var command = connection.CreateCommand();
                command.CommandText = @"
MERGE [PlayerNumberCounters] WITH (HOLDLOCK) AS target
USING (SELECT @year AS [Year]) AS source
ON target.[Year] = source.[Year]
WHEN MATCHED THEN UPDATE SET [LastNumber] = target.[LastNumber] + 1
WHEN NOT MATCHED THEN INSERT ([Year], [LastNumber]) VALUES (source.[Year], 1)
OUTPUT INSERTED.[LastNumber];";

                var yearParameter = command.CreateParameter();
                yearParameter.ParameterName = "@year";
                yearParameter.Value = year;
                command.Parameters.Add(yearParameter);

                var currentTransaction = _context.Database.CurrentTransaction;
                if (currentTransaction != null)
                {
                    command.Transaction = currentTransaction.GetDbTransaction();
                }

                var result = await command.ExecuteScalarAsync(cancellationToken);
                var sequence = Convert.ToInt32(result);
                return $"PRBA-P-{year}-{sequence:D6}";
            }
            finally
            {
                if (wasClosed)
                {
                    await _context.Database.CloseConnectionAsync();
                }
            }
        }
    }
}
