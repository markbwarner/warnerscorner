const layers = [
  ["Memory / compute","In use","High","M3 3h18v18H3zM8 8h8v8H8z",
   "A cloud administrator inspects a running workload.",
   "A hardware-backed trusted execution environment can isolate working memory from the host. Verify the workload’s identity before releasing keys.",
   "The protected program can still disclose the data it processes. Check its outputs and logs for sensitive values.",
   "Confidential computing","https://docs-cybersec.thalesgroup.com/bundle/v2.21-cdsp-cm/page/admin/cte_ag/cte-cc/index.html"],
  ["Application","Before storage","High","M8 5 1 12l7 7m8-14 7 7-7 7M14 2l-4 20",
   "Someone copies the entire customer database.",
   "Encrypt sensitive fields in the application or replace them with tokens before writing to storage. Keep decryption permissions separate from database access.",
   "An authorized session may still request many records. Test bulk exports, enforce per-record access and alert on unusual volume.",
   "Application data protection","https://cpl.thalesgroup.com/encryption/ciphertrust-restful-data-protection"],
  ["Database","At rest","Medium to high","M3 5C3 0 21 0 21 5S3 10 3 5V19C3 24 21 24 21 19V5M3 12C3 17 21 17 21 12",
   "A contractor with database access queries sensitive columns.",
   "Transparent data encryption (TDE) protects stored database files. Column encryption can also restrict readable fields when the contractor has no permission to decrypt them.",
   "A permitted query can return entire tables under TDE. Use a test account to confirm which fields appear in an export.",
   "Database protection","https://docs-cybersec.thalesgroup.com/bundle/latest-cdsp-ctdp/page/admin/index.html"],
  ["File system","At rest","Medium","M2 5h8l3 3h9v12H2ZM2 11h20",
   "A storage administrator copies a payroll folder.",
   "File encryption with separate user and process policies can restrict access to approved services and audit reads.",
   "An approved process may still read every file in scope. Test the administrator’s access to both the folder and backup copies.",
   "Transparent encryption","https://cpl.thalesgroup.com/encryption/transparent-encryption"],
  ["Network","In transit","Low to medium","M1 3h8v6H1zM15 15h8v6h-8zM5 9v9h10M9 6h10v9",
   "An observer intercepts traffic between services.",
   "Network encryption secures data in transit across internal networks and the public internet. It helps prevent man-in-the-middle attacks.",
   "Traffic becomes readable where encryption ends. Check every hop from the load balancer to the backend, including certificate validation.",
   "Data in motion","https://cpl.thalesgroup.com/encryption/data-in-motion"],
  ["Disk / storage","At rest","Low","M2 14 6 4h12l4 10v6H2zM2 14h20M6 17h3",
   "A retired drive leaves the data center.",
   "Full-disk encryption protects entire physical drives or volumes. If hardware is lost or stolen, someone without the key cannot read the locked data. KMIP connects storage devices to a key manager.",
   "Once the operating system unlocks the volume, disk encryption alone cannot stop users or programs with read access from copying the data. Verify that a removed drive requires a key, then check what a signed-in user can export.",
   "How KMIP works","https://cpl.thalesgroup.com/encryption/key-management-interoperability-protocol-kmip"]
];
const diagram = document.querySelector("#layers");
layers.forEach(([name,state,effort,path,threat,control,test,label,url],i)=>{
  const button = document.createElement("button");
  button.style.setProperty("--tone",["#b9a6ff","#9eaaff","#7ccaff","#5eead4","#7ddfa6","#f8cc78"][i]);
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${name}<span>${state}</span>`;
  button.onclick = ()=>{
    const resources = [[label,url]];
    if(name === "Database") resources.push(
      ["Transparent encryption","https://cpl.thalesgroup.com/encryption/transparent-encryption"],
      ["Watch the database encryption webcast","https://www.brighttalk.com/webcast/2037/675200"]
    );
    const links = resources.map(([title,href])=>`<a href="${href}">${title} ↗</a>`).join("<br>");
    for(const item of diagram.children) item.setAttribute("aria-pressed",String(item===button));
    document.querySelector("#focus").innerHTML = `<small>${name} · ${effort} effort</small><h2>${threat}</h2><b>What helps</b><p>${control}</p><b>What to check</b><p>${test}</p>${links}`;
  };
  diagram.append(button);
});
diagram.lastElementChild.click();


// Workbook estimates are scenarios. Application attempts have a different denominator.
const risks = [
  ["Disk / storage","Very low","1–2% of breaches","Critical","Entire volume","Drive theft or improper disposal","Someone needs physical access to the media. If they also obtain the key, every record on that volume could be exposed.","Self-encrypting drives and KMIP for key management"],
  ["Network","Low","2–5% of breaches","Moderate","Traffic in transit","Eavesdropping or a man-in-the-middle attack","An observer in the network path could capture traffic that crosses an unprotected connection during the interception window.","TLS, IPsec and Thales High Speed Encryptors"],
  ["File system","Moderate","10–15% of breaches","High","Files on a mount","Unauthorized access by a system or storage administrator","One privileged account may reach every file and database dump on a mount unless separate policies restrict access by user and process.","Thales CipherTrust Transparent Encryption"],
  ["Database","High","20–30% of breaches","High","Entire tables","Unauthorized queries, stolen database credentials or SQL injection","A database account with broad read permissions can export entire tables. Separately controlled column keys can keep selected fields unreadable.","Transparent data encryption (TDE) and column-level encryption"],
  ["Application","High volume","40–50% of attempts","Low if constrained","One record per request","SQL injection or a compromised application account","The workbook assumes a low bypass rate and per-record controls. A single request may expose one record, but repeated requests or bulk access can expose many more.","Application encryption SDKs and tokenization"],
  ["Memory / compute","Very low","<1% of breaches","High","Active workloads","Memory scraping or a compromised hypervisor","A privileged attacker who defeats workload isolation could read sensitive data while the application processes it.","Hardware trusted execution environments (TEEs) and confidential virtual machines"]
];
for (const [name,share,estimate,impact,scope,threat,rationale,tech] of risks) {
  const [,state,effort] = layers.find(layer=>layer[0]===name);
  const row = document.createElement("details");
  const primary = name==="Application" ? "End-to-end" : state;
  row.innerHTML = `<summary class="risk-grid">
    <span>${name}<small>${primary}</small></span>
    <span><em>Estimated share</em>${share}<small>≈ ${estimate.replace("<","&lt;")}</small></span>
    <span><em>Potential impact</em>${impact}<small>${scope}</small></span>
    <span><em>Implementation Effort</em>${effort}</span></summary>
    <div><b>${threat}</b><p>${rationale}</p><strong>Technologies</strong> · ${tech}</div>`;
  document.querySelector("#risk-rows").append(row);
}
