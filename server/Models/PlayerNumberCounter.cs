using System.ComponentModel.DataAnnotations;

namespace server.Models
{
    /// <summary>
    /// Per-year counter used to allocate collision-safe, non-reusable PlayerNumbers.
    /// </summary>
    public class PlayerNumberCounter
    {
        [Key]
        public int Year { get; set; }

        public int LastNumber { get; set; }
    }
}
