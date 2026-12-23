import createNextIntlPlugin from "next-intl/plugin";
export default createNextIntlPlugin()({
	transpilePackages: ["@rytmo/contracts"],
	poweredByHeader: false,
});
