import LegalPageShell from "../components/LegalPageShell";

const Section = ({ title, children }) => (
    <section>
        <h2 className="mb-3 text-xl font-bold text-slate-900">{title}</h2>
        <div className="space-y-2 text-sm leading-relaxed text-slate-600">
            {children}
        </div>
    </section>
);

const ReturnsRefundsView = () => {
    return (
        <LegalPageShell
            title="Returns & Refunds"
            lastUpdated="December 21, 2026"
        >
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
                <Section title="Return & Refund Policy">
                    <ol className="list-decimal space-y-3 pl-5 text-slate-700">
                        <li>
                            <strong className="text-slate-900">
                                No Returns After Opening:
                            </strong>{" "}
                            Because all DIY electronic components are
                            factory-sealed and sensitive to wiring or voltage,
                            we do not offer returns, replacements, or functional
                            warranties once opened or used.
                        </li>
                        <li>
                            <strong className="text-slate-900">
                                Delivery Damage & Missing Items:
                            </strong>{" "}
                            We only cover physical transit damage or missing
                            items found when the parcel is first opened.
                        </li>
                        <li>
                            <strong className="text-slate-900">
                                3-Day Reporting Window:
                            </strong>{" "}
                            Any delivery issue must be reported within{" "}
                            <strong className="text-slate-900">
                                3 days of delivery
                            </strong>
                            .
                        </li>
                        <li>
                            <strong className="text-slate-900">
                                Unboxing Video Required:
                            </strong>{" "}
                            Claims must include a{" "}
                            <strong className="text-slate-900">
                                complete, unedited unboxing video
                            </strong>{" "}
                            showing the sealed parcel being opened and the issue
                            clearly visible.
                        </li>
                    </ol>
                </Section>
            </div>
        </LegalPageShell>
    );
};

export default ReturnsRefundsView;
