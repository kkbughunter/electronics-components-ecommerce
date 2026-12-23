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
            title="Returns & Replacement"
            lastUpdated="December 22, 2026"
        >
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
                <Section title="Return & Replacement Policy">
                    <p className="mb-4 text-slate-700">
                        Thank you for shopping with us. Please read our Return
                        and Replacement Policy carefully before placing an
                        order.
                    </p>
                    <ol className="list-decimal space-y-4 pl-5 text-slate-700">
                        <li>
                            <strong className="text-slate-900">
                                General Return Policy:
                            </strong>{" "}
                            We do not accept general returns on any electronics
                            products or components once delivered. Please verify
                            all product specifications and compatibility before
                            completing your purchase.
                        </li>
                        <li>
                            <strong className="text-slate-900">
                                Eligibility for Damaged:
                            </strong>{" "}
                            A return or replacement will only be considered if
                            the product arrives with packaging damage, provided the following
                            conditions are met:
                            <ul className="mt-2 list-disc space-y-2 pl-5">
                                <li>
                                    <strong className="text-slate-900">
                                        Reporting Window:
                                    </strong>{" "}
                                    The issue must be reported to our customer
                                    support team within{" "}
                                    <strong className="text-slate-900">
                                        3 days of delivery
                                    </strong>
                                    . Requests made after this period will not
                                    be accepted.
                                </li>
                                <li>
                                    <strong className="text-slate-900">
                                        Mandatory Video Proof:
                                    </strong>{" "}
                                    You must provide a{" "}
                                    <strong className="text-slate-900">
                                        continuous, unedited video
                                    </strong>{" "}
                                    showing both the{" "}
                                    <strong className="text-slate-900">
                                        unpacking
                                    </strong>{" "}
                                    of the sealed parcel and the{" "}
                                    <strong className="text-slate-900">
                                        initial testing
                                    </strong>{" "}
                                    of the product. Videos with cuts, pauses, or
                                    edits will not be accepted as valid proof.
                                </li>
                            </ul>
                        </li>
                        <li>
                            <strong className="text-slate-900">
                                Return Shipping & Inspection Process:
                            </strong>
                            <ul className="mt-2 list-disc space-y-2 pl-5">
                                <li>
                                    <strong className="text-slate-900">
                                        Return Shipping:
                                    </strong>{" "}
                                    Once your claim is approved for review, you
                                    are required to ship the product back to us
                                    safely in its original packaging.
                                </li>
                                <li>
                                    <strong className="text-slate-900">
                                        Technical Inspection:
                                    </strong>{" "}
                                    Upon receiving the returned item, our
                                    technical team will inspect the product.
                                </li>
                                <li>
                                    <strong className="text-slate-900">
                                        Exclusions:
                                    </strong>{" "}
                                    Replacements or refunds will{" "}
                                    <strong className="text-slate-900">
                                        not
                                    </strong>{" "}
                                    be approved if the inspection reveals any
                                    burn marks, physical damage, or damage
                                    caused by user mishandling or improper
                                    installation.
                                </li>
                                <li>
                                    <strong className="text-slate-900">
                                        Resolution:
                                    </strong>{" "}
                                    If the product passes inspection with no
                                    signs of user-induced damage and the defect
                                    is confirmed, we will promptly process a{" "}
                                    <strong className="text-slate-900">
                                        replacement
                                    </strong>{" "}
                                    or a{" "}
                                    <strong className="text-slate-900">
                                        refund
                                    </strong>
                                    .
                                </li>
                            </ul>
                        </li>
                    </ol>
                </Section>
            </div>
        </LegalPageShell>
    );
};

export default ReturnsRefundsView;