import { useRef, useState } from "react";
import BrandMark from "../components/BrandMark";
import PageHead from "../components/PageHead";
import { IconUpload } from "../components/Icons";
import { useToast } from "../components/Toast";
import { updateCompany, useData } from "../lib/store";

export default function Settings() {
  const data = useData();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(data.company.name);

  const pickLogo = async (file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }).catch(() => null);
    if (dataUrl) {
      updateCompany({ logo: dataUrl });
      toast({ title: "Logo updated" });
    }
  };

  return (
    <>
      <PageHead title="Settings" sub="The organisation's identity — its name, logo, and the prefix used for every Login ID." />

      <section className="card card-pad stack g20" style={{ maxWidth: 560 }}>
        <div className="row g20">
          <span className="logo-upload-box" style={{ width: 68, height: 68 }}>
            {data.company.logo ? <img src={data.company.logo} alt="" /> : <BrandMark size={68} label={data.company.prefix} />}
          </span>
          <div className="stack g8">
            <button className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
              <IconUpload size={14} />
              Change logo
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void pickLogo(file);
                event.target.value = "";
              }}
            />
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="company-name">
            Company name
          </label>
          <input
            id="company-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => {
              if (name.trim() && name.trim() !== data.company.name) {
                updateCompany({ name: name.trim() });
                toast({ title: "Company name updated" });
              }
            }}
          />
        </div>

        <div className="dl">
          <dt>Login ID prefix</dt>
          <dd className="mono-lg">{data.company.prefix}</dd>
        </div>
        <p className="hint">
          Changing the name doesn't change existing Login IDs — only new hires get the current
          prefix.
        </p>
      </section>
    </>
  );
}
