# Git dates for the footer: site.data.git.first is the first commit (when the site was
# started) and site.data.git.last the latest one, both ISO 8601. Outside a git checkout,
# or without git, they stay empty and the footer leaves them out.
# The deploy workflow checks out the full history (fetch-depth: 0) so the first commit is there.
require "open3"

module GitDates
  class Generator < Jekyll::Generator
    safe true
    priority :highest

    def generate(site)
      dates = git(site.source, "log", "--reverse", "--format=%cI").lines.map(&:strip)
      site.data["git"] = { "first" => dates.first, "last" => dates.last }
    end

    private

    def git(dir, *args)
      out, status = Open3.capture2("git", *args, chdir: dir, err: File::NULL)
      status.success? ? out : ""
    rescue SystemCallError
      ""
    end
  end
end
